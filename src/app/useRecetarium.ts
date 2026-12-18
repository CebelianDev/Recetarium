import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { AppState, Recipe, ShoppingState } from '../shared/domain/types';
import {
  db,
  getFavorites,
  getShopping,
  migrateLegacyIfNeeded,
  setFavorites,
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

  useEffect(() => {
    let alive = true;
    migrateLegacyIfNeeded()
      .catch((err) => console.error('Recetarium DB: migración:', err))
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const recipes = useLiveQuery(() => db.recipes.orderBy('createdAt').toArray(), [ready]);
  const favoritesRow = useLiveQuery(() => db.settings.get('favorites'), [ready]);
  const shoppingRow = useLiveQuery(() => db.settings.get('shopping'), [ready]);

  const state: AppState | undefined =
    ready && recipes && favoritesRow && shoppingRow
      ? {
          recipes,
          favorites: (favoritesRow.value as string[] | undefined) ?? [],
          shopping:
            (shoppingRow.value as ShoppingState | undefined) ?? {
              selectedRecipeIds: [],
              checkedKeys: [],
              extras: [],
            },
        }
      : undefined;

  const toggleFavorite = useCallback((id: string) => {
    run(async () => {
      const favorites = await getFavorites();
      await setFavorites(
        favorites.includes(id) ? favorites.filter((f) => f !== id) : [id, ...favorites],
      );
    });
  }, []);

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
        const favorites = await getFavorites();
        await setFavorites(favorites.filter((f) => f !== id));
        const shopping = await getShopping();
        await setShopping({
          ...shopping,
          selectedRecipeIds: shopping.selectedRecipeIds.filter((r) => r !== id),
        });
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
      });
    });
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
    toggleFavorite,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    toggleShoppingRecipe,
    toggleShoppingChecked,
    addShoppingExtra,
    clearShoppingChecks,
  };
}

export type RecetariumStore = ReturnType<typeof useRecetarium>;
