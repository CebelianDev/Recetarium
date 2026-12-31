import Dexie, { type Table } from 'dexie';
import type { AppState, PantryState, Recipe, ShoppingState } from '../domain/types';
import { addOwnedIngredient, sanitizePantryQuantities } from '../domain/ingredients';
import { seedState } from './seed';
import { clearLegacyState, loadState } from '../storage/appStorage';
import { deriveTagsFromCategory } from '../domain/taxonomy';
import { capitalizeTitle } from '../domain/text';
import type { RecipeOrigin } from '../domain/types';
import { CATALOG_VERSION, catalogRecipes } from './catalog';

/** Rellena etiquetas/origen en recetas guardadas antes de existir esos campos. */
function enrichRecipe(r: Recipe): Recipe {
  const origin: RecipeOrigin = r.origin ?? (r.createdByUser ? 'user' : 'seed');
  return {
    ...r,
    title: capitalizeTitle(r.title),
    origin,
    favorite: r.favorite ?? false,
    tags: r.tags && r.tags.length > 0 ? r.tags : deriveTagsFromCategory(r.category),
  };
}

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
    // v2: etiquetas por faceta y origen (user/seed/themealdb) en cada receta.
    this.version(2)
      .stores({
        recipes: 'id, category, difficulty, createdByUser, featured, createdAt, minutes, origin',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        const rows = (await tx.table('recipes').toArray()) as Recipe[];
        await tx.table('recipes').bulkPut(rows.map(enrichRecipe));
      });
    // v3: se retira el campo sourceUrl de las recetas ya guardadas.
    this.version(3)
      .stores({
        recipes: 'id, category, difficulty, createdByUser, featured, createdAt, minutes, origin',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        const rows = (await tx.table('recipes').toArray()) as (Recipe & { sourceUrl?: string })[];
        await tx.table('recipes').bulkPut(
          rows.map((r) => {
            const { sourceUrl: _retirado, ...rest } = r;
            return rest;
          }),
        );
      });
    // v4: títulos de receta con la inicial en mayúscula.
    this.version(4)
      .stores({
        recipes: 'id, category, difficulty, createdByUser, featured, createdAt, minutes, origin',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        const rows = (await tx.table('recipes').toArray()) as Recipe[];
        await tx.table('recipes').bulkPut(
          rows.map((r) => ({ ...r, title: capitalizeTitle(r.title) })),
        );
      });
    // v5: campo favorite en las recetas (false por defecto).
    this.version(5)
      .stores({
        recipes: 'id, category, difficulty, createdByUser, featured, createdAt, minutes, origin',
        settings: 'key',
      })
      .upgrade(async (tx) => {
        const rows = (await tx.table('recipes').toArray()) as Recipe[];
        await tx.table('recipes').bulkPut(
          rows.map((r) => ({ ...r, favorite: r.favorite ?? false })),
        );
      });
  }
}

export const db = new RecetariumDatabase();

const SHOPPING_KEY = 'shopping';
const PANTRY_KEY = 'pantry';
const CATALOG_VERSION_KEY = 'catalogVersion';
const CATALOG_TOMBSTONES_KEY = 'catalogTombstones';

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
    ...enrichRecipe(r),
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

/** Ids externos del catálogo que el usuario borró: no deben resucitar al reimportar. */
export async function getCatalogTombstones(): Promise<string[]> {
  const row = await db.settings.get(CATALOG_TOMBSTONES_KEY);
  const value = row?.value;
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export async function addCatalogTombstones(externalIds: string[]): Promise<void> {
  if (externalIds.length === 0) return;
  const existing = await getCatalogTombstones();
  const merged = [...new Set([...existing, ...externalIds])];
  await db.settings.put({ key: CATALOG_TOMBSTONES_KEY, value: merged });
}

/**
 * Importa el catálogo externo (Fase 2) a la tabla de recetas una sola vez
 * por versión. Son filas normales: el usuario puede editarlas y borrarlas;
 * las borradas quedan en tumbas para no reaparecer en futuras versiones.
 */
export async function importCatalogIfNeeded(): Promise<void> {
  const row = await db.settings.get(CATALOG_VERSION_KEY);
  if (row?.value === CATALOG_VERSION) return;
  const tombstones = new Set(await getCatalogTombstones());
  await db.transaction('rw', db.recipes, db.settings, async () => {
    const existing = await db.recipes.bulkGet(
      catalogRecipes.map((r) => r.id).filter((id) => !tombstones.has(id)),
    );
    const existingById = new Map(
      existing.filter((r): r is Recipe => Boolean(r)).map((r) => [r.id, r]),
    );
    const fresh = catalogRecipes
      .filter((r) => !r.externalId || !tombstones.has(r.externalId))
      .map((r, i) => {
        const base: Recipe = {
          ...r,
          title: capitalizeTitle(r.title),
          favorite: false,
          createdAt: 2000 + ((i * 7919) % 80000),
        };
        const prev = existingById.get(r.id);
        if (!prev) return base;
        // Conserva favoritos, createdAt y fotos propias; solo migra la URL
        // remota antigua a la imagen local optimizada. Si la receta tiene
        // ediciones del usuario, se respeta entera; si no, se actualiza el
        // contenido del catálogo (ingredientes, pasos, etc.).
        const keepUserImage = Boolean(prev.image) && !prev.image!.startsWith('https://www.themealdb.com/');
        const image = keepUserImage ? prev.image : base.image;
        if (prev.createdByUser) return { ...prev, image };
        return {
          ...base,
          favorite: prev.favorite ?? false,
          createdAt: prev.createdAt ?? base.createdAt,
          image,
        };
      });
    if (fresh.length > 0) await db.recipes.bulkPut(fresh);
    await db.settings.put({ key: CATALOG_VERSION_KEY, value: CATALOG_VERSION });
  });
}
