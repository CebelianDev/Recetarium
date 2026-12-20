import type { Aisle, Recipe, ShoppingState } from './types';
import { scaleAmount, servingsFactor } from './amounts';
import { canonicalIngredientKey } from './ingredients';

export interface ShoppingItemBase {
  key: string;
  name: string;
  amount: string;
  sourceLabel: string;
  aisle: Aisle;
}

/** Nombre corto para la etiqueta de origen ("Shakshuka", "Pasta al limón"...). */
export function shortTitle(title: string): string {
  return title
    .replace(' fresca', '')
    .replace(' y albahaca', '')
    .replace(' con tomate asado', '');
}

/**
 * Nº de entradas visibles en la compra: recetas activas + productos extra
 * (sin contar los extras ocultos por duplicar un ingrediente de una receta).
 */
export function countShoppingEntries(recipes: Recipe[], shopping: ShoppingState): number {
  const existingIds = new Set(recipes.map((recipe) => recipe.id));
  const recipeCount = shopping.selectedRecipeIds.filter((id) => existingIds.has(id)).length;
  const extraCount = buildShoppingItems(recipes, shopping).filter((item) =>
    item.key.startsWith('extra:'),
  ).length;
  return recipeCount + extraCount;
}

/**
 * Construye los ítems de la lista de la compra a partir de las recetas
 * seleccionadas (con sus raciones) y de los productos extra.
 * No conoce el estado de compra: "En la cesta" se deriva al pintar.
 */
export function buildShoppingItems(recipes: Recipe[], shopping: ShoppingState): ShoppingItemBase[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const servingsByRecipe = shopping.servingsByRecipe ?? {};
  const removedKeys = shopping.removedKeys ?? [];
  const items: ShoppingItemBase[] = [];
  const recipeItemKeys = new Set<string>();

  for (const recipeId of shopping.selectedRecipeIds) {
    const recipe = byId.get(recipeId);
    if (!recipe) continue;
    const servings = servingsByRecipe[recipeId] ?? recipe.portions;
    const factor = servingsFactor(servings, recipe.portions);
    recipe.ingredients.forEach((ing, index) => {
      const key = `${recipeId}#${index}`;
      if (removedKeys.includes(key)) return;
      const ingredientKey = canonicalIngredientKey(ing.name);
      if (ingredientKey) recipeItemKeys.add(ingredientKey);
      items.push({
        key,
        name: ing.name,
        amount: scaleAmount(ing.amount, factor),
        sourceLabel: shortTitle(recipe.title),
        aisle: ing.aisle,
      });
    });
  }

  for (const extra of shopping.extras) {
    const ingredientKey = canonicalIngredientKey(extra.text);
    // Si el ingrediente ya viene de una receta seleccionada, no lo duplicamos.
    if (ingredientKey && recipeItemKeys.has(ingredientKey)) continue;
    items.push({
      key: `extra:${extra.id}`,
      name: extra.text,
      amount: extra.amount ?? '',
      sourceLabel: extra.sourceLabel ?? 'Añadido por ti',
      aisle: extra.aisle ?? 'Otros',
    });
  }

  return items;
}
