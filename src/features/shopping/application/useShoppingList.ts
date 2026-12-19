import { useMemo } from 'react';
import type { Aisle, Recipe, ShoppingState } from '../../../shared/domain/types';
import { AISLE_ORDER } from '../../../shared/domain/types';
import { scaleAmount, servingsFactor } from '../../../shared/domain/amounts';

export interface ShoppingItem {
  key: string;
  name: string;
  amount: string;
  sourceLabel: string;
  aisle: Aisle;
  checked: boolean;
}

export interface ShoppingGroup {
  aisle: Aisle;
  items: ShoppingItem[];
}

/** Nombre corto para la etiqueta de origen ("Shakshuka", "Pasta al limón"...). */
export function shortTitle(title: string): string {
  return title
    .replace(' fresca', '')
    .replace(' y albahaca', '')
    .replace(' con tomate asado', '');
}

export function useShoppingList(recipes: Recipe[], shopping: ShoppingState) {
  return useMemo(() => {
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const servingsByRecipe = shopping.servingsByRecipe ?? {};
    const removedKeys = shopping.removedKeys ?? [];
    const servingsOf = (recipe: Recipe) => servingsByRecipe[recipe.id] ?? recipe.portions;
    const items: ShoppingItem[] = [];

    for (const recipeId of shopping.selectedRecipeIds) {
      const recipe = byId.get(recipeId);
      if (!recipe) continue;
      const factor = servingsFactor(servingsOf(recipe), recipe.portions);
      recipe.ingredients.forEach((ing, index) => {
        const key = `${recipeId}#${index}`;
        if (removedKeys.includes(key)) return;
        items.push({
          key,
          name: ing.name,
          amount: scaleAmount(ing.amount, factor),
          sourceLabel: shortTitle(recipe.title),
          aisle: ing.aisle,
          checked: shopping.checkedKeys.includes(key),
        });
      });
    }

    for (const extra of shopping.extras) {
      const key = `extra:${extra.id}`;
      items.push({
        key,
        name: extra.text,
        amount: '',
        sourceLabel: 'Añadido por ti',
        aisle: 'Otros',
        checked: shopping.checkedKeys.includes(key),
      });
    }

    const groups: ShoppingGroup[] = AISLE_ORDER.map((aisle) => ({
      aisle,
      items: items.filter((i) => i.aisle === aisle),
    })).filter((g) => g.items.length > 0);

    const selectedRecipes = shopping.selectedRecipeIds
      .map((id) => byId.get(id))
      .filter((r): r is Recipe => Boolean(r));

    return {
      groups,
      selectedRecipes,
      servingsOf,
      remaining: items.filter((i) => !i.checked).length,
      total: items.length,
    };
  }, [recipes, shopping]);
}
