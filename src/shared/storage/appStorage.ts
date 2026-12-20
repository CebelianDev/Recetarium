import type { AppState, Recipe, ShoppingExtra } from '../domain/types';
import { addOwnedIngredient } from '../domain/ingredients';

const STORAGE_KEY = 'recetarium:v1';

interface LegacyState {
  recipes?: Recipe[];
  shopping?: {
    selectedRecipeIds?: string[];
    checkedKeys?: string[];
    extras?: ShoppingExtra[];
  };
}

export function loadState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LegacyState;
    if (!parsed || !Array.isArray(parsed.recipes)) {
      return null;
    }

    const recipes = parsed.recipes;
    let owned: string[] = [];
    for (const key of parsed.shopping?.checkedKeys ?? []) {
      let name: string | undefined;
      if (key.startsWith('extra:')) {
        const extraId = key.slice('extra:'.length);
        name = parsed.shopping?.extras?.find((extra) => extra.id === extraId)?.text;
      } else {
        const [recipeId, indexRaw] = key.split('#');
        const ingredientIndex = Number(indexRaw);
        if (Number.isInteger(ingredientIndex)) {
          name = recipes.find((r) => r.id === recipeId)?.ingredients[ingredientIndex]?.name;
        }
      }
      if (name) owned = addOwnedIngredient(owned, name);
    }

    return {
      recipes,
      shopping: {
        selectedRecipeIds: parsed.shopping?.selectedRecipeIds ?? [],
        extras: parsed.shopping?.extras ?? [],
        removedKeys: [],
      },
      pantry: { owned },
    };
  } catch {
    return null;
  }
}

/** Borra el legado v1 una vez importado en Dexie. */
export function clearLegacyState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* sin almacenamiento disponible */
  }
}
