import Dexie, { type Table } from 'dexie';
import type { AppState, PantryState, Recipe, ShoppingState } from '../domain/types';
import { addOwnedIngredient, sanitizePantryQuantities } from '../domain/ingredients';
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
const PANTRY_KEY = 'pantry';

const EMPTY_SHOPPING: ShoppingState = {
  selectedRecipeIds: [],
  extras: [],
  removedKeys: [],
  purchasedKeys: [],
};

const EMPTY_PANTRY: PantryState = { owned: [], quantities: {} };

type StoredShopping = Partial<ShoppingState> & { checkedKeys?: string[] };

export async function getShopping(): Promise<ShoppingState> {
  const row = await db.settings.get(SHOPPING_KEY);
  const stored = row?.value as StoredShopping | undefined;
  if (!stored) return { ...EMPTY_SHOPPING };
  const shopping: ShoppingState = {
    selectedRecipeIds: stored.selectedRecipeIds ?? [],
    extras: stored.extras ?? [],
    removedKeys: stored.removedKeys ?? [],
    purchasedKeys: stored.purchasedKeys ?? [],
  };
  if (stored.servingsByRecipe) shopping.servingsByRecipe = stored.servingsByRecipe;
  return shopping;
}

export async function setShopping(shopping: ShoppingState): Promise<void> {
  await db.settings.put({ key: SHOPPING_KEY, value: shopping });
}

export async function getPantry(): Promise<PantryState> {
  const row = await db.settings.get(PANTRY_KEY);
  const stored = row?.value as Partial<PantryState> | undefined;
  const owned = Array.isArray(stored?.owned)
    ? stored.owned.filter((name): name is string => typeof name === 'string')
    : [];
  return {
    owned,
    quantities: sanitizePantryQuantities(stored?.quantities, owned),
  };
}

export async function setPantry(pantry: PantryState): Promise<void> {
  const owned = pantry.owned;
  await db.settings.put({
    key: PANTRY_KEY,
    value: {
      owned,
      quantities: sanitizePantryQuantities(pantry.quantities, owned),
    } satisfies PantryState,
  });
}

/**
 * Quita la antigua preconfiguración de compra (recetas y "En despensa" de
 * ejemplo) solo si la BD todavía la conserva intacta; no toca datos del usuario.
 */
export async function clearSeedShoppingPreset(): Promise<void> {
  const row = await db.settings.get(SHOPPING_KEY);
  const shopping = row?.value as StoredShopping | undefined;
  if (!shopping) return;

  const selectedRecipeIds = shopping.selectedRecipeIds ?? [];
  const checkedKeys = shopping.checkedKeys ?? [];
  const extras = shopping.extras ?? [];
  const isSeedPreset =
    selectedRecipeIds.length === 2 &&
    selectedRecipeIds[0] === 'shakshuka' &&
    selectedRecipeIds[1] === 'pasta-limon' &&
    checkedKeys.length === 1 &&
    checkedKeys[0] === 'shakshuka#4' &&
    extras.length === 0 &&
    Object.keys(shopping.servingsByRecipe ?? {}).length === 0;
  if (!isSeedPreset) return;

  await setShopping({ ...EMPTY_SHOPPING });
}

/**
 * Migra los antiguos checks «En despensa» (checkedKeys de la compra) a la
 * despensa: los ingredientes marcados pasan a `pantry.owned`. Después limpia
 * `checkedKeys` del registro guardado para no volver a migrarlo.
 */
export async function migrateCheckedKeysToPantry(): Promise<void> {
  const [shoppingRow, pantryRow, recipes] = await Promise.all([
    db.settings.get(SHOPPING_KEY),
    db.settings.get(PANTRY_KEY),
    db.recipes.toArray(),
  ]);

  const raw = shoppingRow?.value as StoredShopping | undefined;
  const checkedKeys = Array.isArray(raw?.checkedKeys) ? raw.checkedKeys : [];
  const storedPantry = pantryRow?.value as PantryState | undefined;
  let owned = storedPantry?.owned ?? [];

  for (const key of checkedKeys) {
    let name: string | undefined;
    if (key.startsWith('extra:')) {
      const extraId = key.slice('extra:'.length);
      name = raw?.extras?.find((extra) => extra.id === extraId)?.text;
    } else {
      const [recipeId, indexRaw] = key.split('#');
      const ingredientIndex = Number(indexRaw);
      if (Number.isInteger(ingredientIndex)) {
        const recipe = recipes.find((r) => r.id === recipeId);
        name = recipe?.ingredients[ingredientIndex]?.name;
      }
    }
    if (name) owned = addOwnedIngredient(owned, name);
  }

  if (raw && Object.prototype.hasOwnProperty.call(raw, 'checkedKeys')) {
    const { checkedKeys: _legacy, ...rest } = raw;
    const clean: ShoppingState = {
      selectedRecipeIds: rest.selectedRecipeIds ?? [],
      extras: rest.extras ?? [],
      removedKeys: rest.removedKeys ?? [],
      purchasedKeys: rest.purchasedKeys ?? [],
    };
    if (rest.servingsByRecipe) clean.servingsByRecipe = rest.servingsByRecipe;
    await setShopping(clean);
  }

  if (!pantryRow || checkedKeys.length > 0) {
    await setPantry({ owned, quantities: storedPantry?.quantities });
  }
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
    await db.settings.bulkPut([
      { key: SHOPPING_KEY, value: initial.shopping },
      { key: PANTRY_KEY, value: initial.pantry ?? EMPTY_PANTRY },
    ]);
  });

  clearLegacyState();
}
