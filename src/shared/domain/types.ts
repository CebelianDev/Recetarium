export type Difficulty = 'Fácil' | 'Media' | 'Elaborada';

export type Category =
  | 'Desayunos'
  | 'Almuerzos'
  | 'Sopas y cremas'
  | 'Postres'
  | 'Vegano';

export const CATEGORIES: Category[] = [
  'Desayunos',
  'Almuerzos',
  'Sopas y cremas',
  'Postres',
  'Vegano',
];

export type Aisle =
  | 'Frescos y verdura'
  | 'Lácteos y huevos'
  | 'Despensa y pasta'
  | 'Otros';

export const AISLE_ORDER: Aisle[] = [
  'Frescos y verdura',
  'Lácteos y huevos',
  'Despensa y pasta',
  'Otros',
];

export interface Ingredient {
  name: string;
  amount: string;
  aisle: Aisle;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  minutes: number;
  portions: number;
  difficulty: Difficulty;
  category: Category;
  /** Etiqueta corta opcional para la insignia del detalle (p. ej. "Desayuno y cena"). */
  badge?: string;
  image: string | null;
  ingredients: Ingredient[];
  steps: string[];
  notes?: string;
  createdByUser: boolean;
  featured?: boolean;
  /** Orden de inserción en la BD (índice de listados). */
  createdAt?: number;
}

export interface ShoppingExtra {
  id: string;
  text: string;
}

export interface ShoppingState {
  selectedRecipeIds: string[];
  checkedKeys: string[];
  extras: ShoppingExtra[];
  /** Raciones elegidas por receta; si falta, se usan las de la receta. */
  servingsByRecipe?: Record<string, number>;
  /** Claves de ingredientes eliminados manualmente de la lista ("receta#índice"). */
  removedKeys?: string[];
}

export interface AppState {
  recipes: Recipe[];
  shopping: ShoppingState;
}
