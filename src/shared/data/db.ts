import Dexie, { type Table } from 'dexie';
import type { AppState, Recipe, ShoppingState } from '../domain/types';
import { seedState } from './seed';
import { clearLegacyState, loadState } from '../storage/appStorage';

export interface SettingRow {
  key: string;
  value: unknown;
}

class RecetariumDatabase extends Dexie {
  recipes!: Table<Recipe, string>;
  settings!: Table<SettingRow, string>;

  constructor() {
    super('recetarium');
    this.version(1).stores({
      recipes: 'id, category, difficulty, createdByUser, featured, createdAt, minutes',
      settings: 'key',
    });
  }
}

export const db = new RecetariumDatabase();

const SHOPPING_KEY = 'shopping';

export async function getShopping(): Promise<ShoppingState> {
  const row = await db.settings.get(SHOPPING_KEY);
  return (
    (row?.value as ShoppingState | undefined) ?? {
      selectedRecipeIds: [],
      checkedKeys: [],
      extras: [],
      removedKeys: [],
    }
  );
}

export async function setShopping(shopping: ShoppingState): Promise<void> {
  await db.settings.put({ key: SHOPPING_KEY, value: shopping });
}

/**
 * Quita la antigua preconfiguración de compra (recetas y "En despensa" de
 * ejemplo) solo si la BD todavía la conserva intacta; no toca datos del usuario.
 */
export async function clearSeedShoppingPreset(): Promise<void> {
  const row = await db.settings.get(SHOPPING_KEY);
  const shopping = row?.value as ShoppingState | undefined;
  if (!shopping) return;

  const { selectedRecipeIds, checkedKeys, extras } = shopping;
  const isSeedPreset =
    selectedRecipeIds.length === 2 &&
    selectedRecipeIds[0] === 'shakshuka' &&
    selectedRecipeIds[1] === 'pasta-limon' &&
    checkedKeys.length === 1 &&
    checkedKeys[0] === 'shakshuka#4' &&
    extras.length === 0 &&
    Object.keys(shopping.servingsByRecipe ?? {}).length === 0;
  if (!isSeedPreset) return;

  await setShopping({
    selectedRecipeIds: [],
    checkedKeys: [],
    extras: [],
    removedKeys: [],
  });
}

/**
 * Primera vez con Dexie: si la BD está vacía, importa el estado guardado
 * en localStorage (v1) o los datos semilla, y limpia el legado.
 */
export async function migrateLegacyIfNeeded(): Promise<void> {
  const count = await db.recipes.count();
  if (count > 0) return;

  const initial: AppState = loadState() ?? seedState;
  const recipes = initial.recipes.map((r, i) => ({
    ...r,
    createdAt: r.createdAt ?? 1000 + i,
  }));

  await db.transaction('rw', db.recipes, db.settings, async () => {
    await db.recipes.bulkPut(recipes);
    await db.settings.bulkPut([{ key: SHOPPING_KEY, value: initial.shopping }]);
  });

  clearLegacyState();
}
