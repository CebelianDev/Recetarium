import type { Aisle, PantryUnit, Recipe } from '../../../shared/domain/types';
import { AISLE_ORDER } from '../../../shared/domain/types';
import {
  canonicalIngredientKey,
  ingredientDisplayLabel,
  isIngredientOwned,
  normalizeIngredient,
  suggestPantryUnit,
} from '../../../shared/domain/ingredients';

export interface PantryCatalogItem {
  key: string;
  label: string;
  aisle: Aisle;
  /** Texto normalizado para buscar por etiqueta o por nombres de receta. */
  searchText: string;
  /** Producto propio que no aparece en ninguna receta. */
  custom: boolean;
  owned: boolean;
  /** Unidad habitual según las recetas (para preseleccionar al anotar cantidad). */
  suggestedUnit?: PantryUnit;
}

export interface PantryCatalogGroup {
  aisle: Aisle;
  items: PantryCatalogItem[];
}

/**
 * Catálogo de la despensa: ingredientes únicos de todas las recetas más los
 * productos propios que el usuario haya añadido (van a «Otros»).
 */
export function buildPantryCatalog(recipes: Recipe[], owned: string[]): PantryCatalogItem[] {
  const recipeKeys = new Set<string>();
  const byKey = new Map<
    string,
    {
      key: string;
      label: string;
      aisle: Aisle;
      names: string[];
      suggestedUnit?: PantryUnit;
    }
  >();

  for (const recipe of recipes) {
    for (const ingredient of recipe.ingredients) {
      const key = canonicalIngredientKey(ingredient.name);
      if (!key) continue;
      recipeKeys.add(key);
      const unit = suggestPantryUnit(ingredient.amount);
      const existing = byKey.get(key);
      if (existing) {
        existing.names.push(ingredient.name);
        if (!existing.suggestedUnit && unit) existing.suggestedUnit = unit;
      } else {
        byKey.set(key, {
          key,
          label: ingredientDisplayLabel(ingredient.name),
          aisle: ingredient.aisle,
          names: [ingredient.name],
          suggestedUnit: unit,
        });
      }
    }
  }

  for (const name of owned) {
    const key = canonicalIngredientKey(name);
    if (!key || byKey.has(key)) continue;
    byKey.set(key, {
      key,
      label: ingredientDisplayLabel(name),
      aisle: 'Otros',
      names: [name],
    });
  }

  const ownedKeys = new Set(owned.map((name) => canonicalIngredientKey(name)));

  return [...byKey.values()]
    .map((item) => ({
      key: item.key,
      label: item.label,
      aisle: item.aisle,
      searchText: normalizeIngredient([item.label, ...item.names].join(' ')),
      custom: !recipeKeys.has(item.key),
      owned: ownedKeys.has(item.key),
      suggestedUnit: item.suggestedUnit,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/** Filtra el catálogo por todos los términos escritos (sin tildes ni mayúsculas). */
export function filterPantryCatalog(items: PantryCatalogItem[], query: string): PantryCatalogItem[] {
  const tokens = normalizeIngredient(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return items;
  return items.filter((item) => tokens.every((token) => item.searchText.includes(token)));
}

export function groupPantryCatalog(items: PantryCatalogItem[]): PantryCatalogGroup[] {
  return AISLE_ORDER.map((aisle) => ({
    aisle,
    items: items.filter((item) => item.aisle === aisle),
  })).filter((group) => group.items.length > 0);
}

export type CookStatus = 'ready' | 'almost' | 'ideas';

export interface RecipeCookability {
  recipe: Recipe;
  total: number;
  ownedCount: number;
  /** Nombres originales de los ingredientes que faltan (como en la receta). */
  missing: string[];
  status: CookStatus;
}

export function getRecipeCookability(recipe: Recipe, owned: string[]): RecipeCookability {
  const missing: string[] = [];
  for (const ingredient of recipe.ingredients) {
    if (!isIngredientOwned(owned, ingredient.name)) missing.push(ingredient.name);
  }
  const total = recipe.ingredients.length;
  const ownedCount = total - missing.length;
  const status: CookStatus =
    missing.length === 0 ? 'ready' : missing.length <= 2 ? 'almost' : 'ideas';
  return { recipe, total, ownedCount, missing, status };
}

export interface CookableGroups {
  ready: RecipeCookability[];
  almost: RecipeCookability[];
  ideas: RecipeCookability[];
  all: RecipeCookability[];
}

/** Agrupa las recetas en Puedes cocinar ahora · Casi lista · Otras ideas. */
export function getCookableGroups(recipes: Recipe[], owned: string[]): CookableGroups {
  const all = recipes.map((recipe) => getRecipeCookability(recipe, owned));
  const byMissingThenTitle = (a: RecipeCookability, b: RecipeCookability) =>
    a.missing.length - b.missing.length ||
    a.recipe.title.localeCompare(b.recipe.title, 'es');

  const ready = all
    .filter((e) => e.status === 'ready')
    .sort((a, b) => a.recipe.minutes - b.recipe.minutes || byMissingThenTitle(a, b));
  const almost = all.filter((e) => e.status === 'almost').sort(byMissingThenTitle);
  const ideas = all.filter((e) => e.status === 'ideas').sort(byMissingThenTitle);

  return { ready, almost, ideas, all: [...ready, ...almost, ...ideas] };
}
