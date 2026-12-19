import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { AppState, Recipe, ShoppingState } from '../shared/domain/types';
import {
  clearSeedShoppingPreset,
  db,
  getShopping,
  migrateLegacyIfNeeded,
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
      .then(() => clearSeedShoppingPreset())
      .catch((err) => console.error('Recetarium DB: migración:', err))
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const recipes = useLiveQuery(() => db.recipes.orderBy('createdAt').toArray(), [ready]);
  const shoppingRow = useLiveQuery(() => db.settings.get('shopping'), [ready]);

  const state: AppState | undefined =
    ready && recipes && shoppingRow
      ? {
          recipes,
          shopping:
            (shoppingRow.value as ShoppingState | undefined) ?? {
              selectedRecipeIds: [],
              checkedKeys: [],
              extras: [],
              removedKeys: [],
            },
        }
      : undefined;

  const addRecipe = useCallback((recipe: Recipe) => {
    run(async () => {
      await db.recipes.add({ ...recipe, createdAt: recipe.createdAt ?? Date.now() });
    });
  }, []);

  const updateRecipe = useCallback((recipe: Recipe) => {
    run(async () => {
      const existing = await db.recipes.get(recipe.id);
      if (!existing) {
        await db.recipes.add({ ...recipe, createdAt: recipe.createdAt ?? Date.now() });
        return;
      }
      await db.recipes.put({
        ...existing,
        ...recipe,
        createdAt: existing.createdAt ?? recipe.createdAt ?? Date.now(),
      });
    });
  }, []);

  const deleteRecipe = useCallback((id: string) => {
    run(async () => {
      await db.transaction('rw', db.recipes, db.settings, async () => {
        await db.recipes.delete(id);
        const shopping = await getShopping();
        const servingsByRecipe = { ...shopping.servingsByRecipe };
        delete servingsByRecipe[id];
        await setShopping({
          ...shopping,
          servingsByRecipe,
          selectedRecipeIds: shopping.selectedRecipeIds.filter((r) => r !== id),
          removedKeys: (shopping.removedKeys ?? []).filter((k) => !k.startsWith(`${id}#`)),
        });
      });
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
      });
    });
  }, []);

  const removeShoppingItem = useCallback((key: string) => {
    run(async () => {
      const shopping = await getShopping();
      if (key.startsWith('extra:')) {
        const extraId = key.slice('extra:'.length);
        await setShopping({
          ...shopping,
          extras: shopping.extras.filter((e) => e.id !== extraId),
          checkedKeys: shopping.checkedKeys.filter((k) => k !== key),
        });
        return;
      }
      if ((shopping.removedKeys ?? []).includes(key)) return;
      await setShopping({
        ...shopping,
        removedKeys: [...(shopping.removedKeys ?? []), key],
        checkedKeys: shopping.checkedKeys.filter((k) => k !== key),
      });
    });
  }, []);

  const setRecipeServings = useCallback((id: string, servings: number) => {
    setSessionServings((prev) => ({ ...prev, [id]: servings }));
  }, []);

  const toggleShoppingChecked = useCallback((key: string) => {
    run(async () => {
      const shopping = await getShopping();
      await setShopping({
        ...shopping,
        checkedKeys: shopping.checkedKeys.includes(key)
          ? shopping.checkedKeys.filter((k) => k !== key)
          : [...shopping.checkedKeys, key],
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

  const clearShoppingChecks = useCallback(() => {
    run(async () => {
      const shopping = await getShopping();
      await setShopping({ ...shopping, checkedKeys: [] });
    });
  }, []);

  return {
    state,
    sessionServings,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    setRecipeServings,
    saveRecipeToShopping,
    toggleShoppingRecipe,
    removeShoppingItem,
    toggleShoppingChecked,
    addShoppingExtra,
    clearShoppingChecks,
  };
}

export type RecetariumStore = ReturnType<typeof useRecetarium>;
