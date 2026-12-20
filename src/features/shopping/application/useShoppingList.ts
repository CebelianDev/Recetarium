import { useMemo } from 'react';
import type { Aisle, Recipe, ShoppingState } from '../../../shared/domain/types';
import { AISLE_ORDER } from '../../../shared/domain/types';
import { buildShoppingItems, shortTitle } from '../../../shared/domain/shoppingList';

export { shortTitle };

export interface ShoppingItem {
  key: string;
  name: string;
  amount: string;
  sourceLabel: string;
  aisle: Aisle;
  /** Marcado = ya comprado / en la cesta (independiente de la despensa). */
  checked: boolean;
}

export interface ShoppingGroup {
  aisle: Aisle;
  items: ShoppingItem[];
}

export function useShoppingList(recipes: Recipe[], shopping: ShoppingState) {
  return useMemo(() => {
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const servingsByRecipe = shopping.servingsByRecipe ?? {};
    const servingsOf = (recipe: Recipe) => servingsByRecipe[recipe.id] ?? recipe.portions;
    const purchasedKeys = new Set(shopping.purchasedKeys ?? []);

    const items: ShoppingItem[] = buildShoppingItems(recipes, shopping).map((item) => ({
      ...item,
      checked: purchasedKeys.has(item.key),
    }));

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
