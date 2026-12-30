import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type {
  AppState,
  PantryQuantity,
  PantryState,
  Recipe,
  ShoppingState,
} from '../shared/domain/types';
import {
  addOwnedIngredient,
  canonicalIngredientKey,
  prunePantryQuantities,
  removeOwnedIngredient,
  toggleOwnedIngredient,
  withPantryQuantity,
} from '../shared/domain/ingredients';
import { buildShoppingItems, shortTitle } from '../shared/domain/shoppingList';
import { scaleAmount, servingsFactor } from '../shared/domain/amounts';
import { mergeIngredients } from '../shared/domain/ingredientMerge';
import { capitalizeTitle } from '../shared/domain/text';
import {
  addCatalogTombstones,
  clearSeedShoppingPreset,
  db,
  getPantry,
  getShopping,
  importCatalogIfNeeded,
  migrateCheckedKeysToPantry,
  migrateLegacyIfNeeded,
  setPantry,
  setShopping,
} from '../shared/data/db';

function run(op: () => Promise<void>): void {
  op().catch((err) => console.error('Recetarium DB:', err));
}

/**
 * Estado global sobre Dexie (IndexedDB): las consultas son reactivas
 * (useLiveQuery) y cada acción escribe directamente en la BD.
 * `state` es undefined mientras la BD se inicializa/migra.
 */
export function useRecetarium() {
  const [ready, setReady] = useState(false);
  // Raciones del detalle: solo viven en memoria durante la sesión (no en Dexie).
  const [sessionServings, setSessionServings] = useState<Record<string, number>>({});

  useEffect(() => {
    let alive = true;
    migrateLegacyIfNeeded()
      .then(() => importCatalogIfNeeded())
      .then(() => clearSeedShoppingPreset())
      .then(() => migrateCheckedKeysToPantry())
      .catch((err) => console.error('Recetarium DB: migración:', err))
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const recipes = useLiveQuery(
    () =>
      db.recipes
        .orderBy('createdAt')
        .toArray()
        .then((rows) =>
          rows.map((recipe) => {
            const ingredients = mergeIngredients(recipe.ingredients);
            return ingredients === recipe.ingredients ? recipe : { ...recipe, ingredients };
          }),
        ),
    [ready],
  );
  const shoppingRow = useLiveQuery(() => db.settings.get('shopping'), [ready]);
  const pantryRow = useLiveQuery(() => db.settings.get('pantry'), [ready]);

  const state: AppState | undefined =
    ready && recipes && shoppingRow && pantryRow
      ? {
          recipes,
          shopping:
            (shoppingRow.value as ShoppingState | undefined) ?? {
              selectedRecipeIds: [],
              extras: [],
              removedKeys: [],
            },
          pantry: (pantryRow.value as PantryState | undefined) ?? {
            owned: [],
            quantities: {},
          },
        }
      : undefined;

  const addRecipe = useCallback((recipe: Recipe) => {
    run(async () => {
      await db.recipes.add({
        ...recipe,
        title: capitalizeTitle(recipe.title),
        createdAt: recipe.createdAt ?? Date.now(),
      });
    });
  }, []);

  const updateRecipe = useCallback((recipe: Recipe) => {
    run(async () => {
      const existing = await db.recipes.get(recipe.id);
      const normalized = { ...recipe, title: capitalizeTitle(recipe.title) };
      if (!existing) {
        await db.recipes.add({ ...normalized, createdAt: normalized.createdAt ?? Date.now() });
        return;
      }
      await db.recipes.put({
        ...existing,
        ...normalized,
        createdAt: existing.createdAt ?? normalized.createdAt ?? Date.now(),
      });
    });
  }, []);

  const deleteRecipe = useCallback((id: string) => {
    run(async () => {
      const target = await db.recipes.get(id);
      await db.transaction('rw', db.recipes, db.settings, async () => {
        await db.recipes.delete(id);
        // Si era del catálogo, queda en tumbas: no resucitará al reimportar.
        if (target?.origin === 'themealdb' && target.externalId) {
          await addCatalogTombstones([target.externalId]);
        }
        const shopping = await getShopping();
        const servingsByRecipe = { ...shopping.servingsByRecipe };
        delete servingsByRecipe[id];
        await setShopping({
          ...shopping,
          servingsByRecipe,
          selectedRecipeIds: shopping.selectedRecipeIds.filter((r) => r !== id),
          removedKeys: (shopping.removedKeys ?? []).filter((k) => !k.startsWith(`${id}#`)),
          purchasedKeys: (shopping.purchasedKeys ?? []).filter(
            (k) => !k.startsWith(`${id}#`),
          ),
        });
      });
    });
  }, []);

  /** Marca o desmarca una receta como favorita. */
  const toggleFavorite = useCallback((id: string) => {
    run(async () => {
      const recipe = await db.recipes.get(id);
      if (!recipe) return;
      await db.recipes.put({ ...recipe, favorite: !recipe.favorite });
    });
  }, []);

  const saveRecipeToShopping = useCallback((id: string, servings: number) => {
    run(async () => {
      const shopping = await getShopping();
      const wasSelected = shopping.selectedRecipeIds.includes(id);
      await setShopping({
        ...shopping,
        selectedRecipeIds: wasSelected
          ? shopping.selectedRecipeIds
          : [...shopping.selectedRecipeIds, id],
        servingsByRecipe: { ...shopping.servingsByRecipe, [id]: servings },
        // Al añadir de nuevo la receta se recuperan los ingredientes eliminados.
        removedKeys: wasSelected
          ? shopping.removedKeys
          : (shopping.removedKeys ?? []).filter((k) => !k.startsWith(`${id}#`)),
        purchasedKeys: wasSelected
          ? shopping.purchasedKeys
          : (shopping.purchasedKeys ?? []).filter((k) => !k.startsWith(`${id}#`)),
      });
    });
  }, []);

  const toggleShoppingRecipe = useCallback((id: string) => {
    run(async () => {
      const shopping = await getShopping();
      await setShopping({
        ...shopping,
        selectedRecipeIds: shopping.selectedRecipeIds.includes(id)
          ? shopping.selectedRecipeIds.filter((r) => r !== id)
          : [...shopping.selectedRecipeIds, id],
        removedKeys: (shopping.removedKeys ?? []).filter((k) => !k.startsWith(`${id}#`)),
        purchasedKeys: (shopping.purchasedKeys ?? []).filter((k) => !k.startsWith(`${id}#`)),
      });
    });
  }, []);

  const removeShoppingItem = useCallback((key: string) => {
    run(async () => {
      const shopping = await getShopping();
      const purchasedKeys = (shopping.purchasedKeys ?? []).filter((k) => k !== key);
      if (key.startsWith('extra:')) {
        const extraId = key.slice('extra:'.length);
        await setShopping({
          ...shopping,
          extras: shopping.extras.filter((e) => e.id !== extraId),
          purchasedKeys,
        });
        return;
      }
      if ((shopping.removedKeys ?? []).includes(key)) return;
      await setShopping({
        ...shopping,
        removedKeys: [...(shopping.removedKeys ?? []), key],
        purchasedKeys,
      });
    });
  }, []);

  /**
   * Cambia las raciones de una receta (en memoria) y, si esa receta ya está en
   * la compra, actualiza allí sus raciones y las cantidades de sus faltantes
   * para que no se compre de menos.
   */
  const setRecipeServings = useCallback((id: string, servings: number) => {
    setSessionServings((prev) => ({ ...prev, [id]: servings }));
    run(async () => {
      const recipe = await db.recipes.get(id);
      if (!recipe) return;
      const shopping = await getShopping();
      const factor = servingsFactor(servings, recipe.portions);
      const selected = shopping.selectedRecipeIds.includes(id);
      let extrasChanged = false;
      const extras = shopping.extras.map((extra) => {
        if (extra.recipeId !== id) return extra;
        const ingredient = recipe.ingredients.find((ing) => ing.name === extra.text);
        if (!ingredient) return extra;
        extrasChanged = true;
        return { ...extra, amount: scaleAmount(ingredient.amount, factor) };
      });
      if (!selected && !extrasChanged) return;
      await setShopping({
        ...shopping,
        extras,
        ...(selected
          ? { servingsByRecipe: { ...shopping.servingsByRecipe, [id]: servings } }
          : {}),
      });
    });
  }, []);

  const addShoppingExtra = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    run(async () => {
      const shopping = await getShopping();
      await setShopping({
        ...shopping,
        extras: [...shopping.extras, { id: `extra-${Date.now()}`, text: trimmed }],
      });
    });
  }, []);

  /** Marca o desmarca un ítem de la compra como ya comprado (en la cesta). */
  const toggleShoppingPurchased = useCallback((key: string) => {
    run(async () => {
      const shopping = await getShopping();
      const purchased = shopping.purchasedKeys ?? [];
      await setShopping({
        ...shopping,
        purchasedKeys: purchased.includes(key)
          ? purchased.filter((k) => k !== key)
          : [...purchased, key],
      });
    });
  }, []);

  /** Desmarca todos los ítems comprados; no toca la despensa. */
  const clearShoppingPurchased = useCallback(() => {
    run(async () => {
      const shopping = await getShopping();
      if ((shopping.purchasedKeys ?? []).length === 0) return;
      await setShopping({ ...shopping, purchasedKeys: [] });
    });
  }, []);

  /** Finaliza la compra: vacía por completo la lista (la despensa no cambia). */
  const finishShopping = useCallback(() => {
    run(async () => {
      await setShopping({
        selectedRecipeIds: [],
        extras: [],
        removedKeys: [],
        purchasedKeys: [],
      });
    });
  }, []);

  /** Añade a la compra faltantes de una receta como productos extra con su cantidad. */
  const addMissingToShopping = useCallback(
    (recipeId: string, names: string[], servings?: number) => {
      if (names.length === 0) return;
      run(async () => {
        const recipes = await db.recipes.toArray();
        const recipe = recipes.find((r) => r.id === recipeId);
        if (!recipe) return;

        const factor = servings ? servingsFactor(servings, recipe.portions) : 1;
        const shopping = await getShopping();
        const existingKeys = new Set(
          buildShoppingItems(recipes, shopping).map((item) => canonicalIngredientKey(item.name)),
        );
        const extras = [...shopping.extras];
        const stamp = Date.now();
        let added = 0;

        for (const name of names) {
          const ingredient = recipe.ingredients.find((ing) => ing.name === name);
          if (!ingredient) continue;
          const key = canonicalIngredientKey(ingredient.name);
          if (!key || existingKeys.has(key)) continue;
          existingKeys.add(key);
          extras.push({
            id: `extra-${stamp}-${added}`,
            text: ingredient.name,
            amount: scaleAmount(ingredient.amount, factor),
            aisle: ingredient.aisle,
            sourceLabel: shortTitle(recipe.title),
            recipeId: recipe.id,
          });
          added += 1;
        }

        if (added > 0) await setShopping({ ...shopping, extras });
      });
    },
    [],
  );

  const togglePantryOwned = useCallback((name: string) => {
    run(async () => {
      const pantry = await getPantry();
      const owned = toggleOwnedIngredient(pantry.owned, name);
      await setPantry(prunePantryQuantities({ ...pantry, owned }));
    });
  }, []);

  const addPantryOwned = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    run(async () => {
      const pantry = await getPantry();
      const next = addOwnedIngredient(pantry.owned, trimmed);
      if (next !== pantry.owned) await setPantry({ ...pantry, owned: next });
    });
  }, []);

  const removePantryOwned = useCallback((name: string) => {
    run(async () => {
      const pantry = await getPantry();
      const next = removeOwnedIngredient(pantry.owned, name);
      if (next !== pantry.owned) {
        await setPantry(prunePantryQuantities({ ...pantry, owned: next }));
      }
    });
  }, []);

  const setPantryQuantity = useCallback((name: string, quantity: PantryQuantity | null) => {
    run(async () => {
      const pantry = await getPantry();
      await setPantry(withPantryQuantity(pantry, name, quantity));
    });
  }, []);

  return {
    state,
    sessionServings,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    toggleFavorite,
    setRecipeServings,
    saveRecipeToShopping,
    toggleShoppingRecipe,
    removeShoppingItem,
    addShoppingExtra,
    toggleShoppingPurchased,
    clearShoppingPurchased,
    finishShopping,
    addMissingToShopping,
    togglePantryOwned,
    addPantryOwned,
    removePantryOwned,
    setPantryQuantity,
  };
}

export type RecetariumStore = ReturnType<typeof useRecetarium>;
