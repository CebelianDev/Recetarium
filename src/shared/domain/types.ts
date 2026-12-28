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
  | 'Carne y pescado'
  | 'Lácteos y huevos'
  | 'Despensa y pasta'
  | 'Especias y salsas'
  | 'Congelados'
  | 'Otros';

export const AISLE_ORDER: Aisle[] = [
  'Frescos y verdura',
  'Carne y pescado',
  'Lácteos y huevos',
  'Despensa y pasta',
  'Especias y salsas',
  'Congelados',
  'Otros',
];

export interface Ingredient {
  name: string;
  amount: string;
  aisle: Aisle;
}

/** De dónde viene una receta: creada por el usuario, semilla o catálogo externo (Fase 2). */
export type RecipeOrigin = 'user' | 'seed' | 'themealdb';

export interface Recipe {
  id: string;
  title: string;
  description: string;
  minutes: number;
  portions: number;
  difficulty: Difficulty;
  category: Category;
  /** Etiquetas por faceta «faceta:valor» (ver taxonomy.ts). Una receta puede tener varias. */
  tags?: string[];
  origin?: RecipeOrigin;
  /** Identificador en la fuente externa (Fase 2, p. ej. TheMealDB), para deduplicar/reimportar. */
  externalId?: string;
  /** Etiqueta corta opcional para la insignia del detalle (p. ej. "Desayuno y cena"). */
  badge?: string;
  image: string | null;
  ingredients: Ingredient[];
  steps: string[];
  notes?: string;
  createdByUser: boolean;
  featured?: boolean;
  /** Marcada como favorita (guardada en la sección de Recetas). */
  favorite?: boolean;
  /** Orden de inserción en la BD (índice de listados). */
  createdAt?: number;
}

export interface ShoppingExtra {
  id: string;
  text: string;
  /** Cantidad opcional (p. ej. al añadir un faltante de una receta). */
  amount?: string;
  /** Pasillo opcional para colocar el extra en su sección de la compra. */
  aisle?: Aisle;
  /** Origen opcional mostrado como subtítulo (p. ej. "Shakshuka"). */
  sourceLabel?: string;
  /** Receta de la que procede (permite rescalar su cantidad al cambiar raciones). */
  recipeId?: string;
}

export interface ShoppingState {
  selectedRecipeIds: string[];
  extras: ShoppingExtra[];
  /** Raciones elegidas por receta; si falta, se usan las de la receta. */
  servingsByRecipe?: Record<string, number>;
  /** Claves de ingredientes eliminados manualmente de la lista ("receta#índice"). */
  removedKeys?: string[];
  /** Claves de ítems ya comprados / en la cesta (independiente de la despensa). */
  purchasedKeys?: string[];
}

/** Unidades disponibles para anotar cantidades en la despensa. */
export const PANTRY_UNITS = [
  'uds',
  'g',
  'kg',
  'ml',
  'l',
  'cdas',
  'cdtas',
  'manojos',
  'sobres',
  'pizcas',
] as const;

export type PantryUnit = (typeof PANTRY_UNITS)[number];

export interface PantryQuantity {
  value: number;
  unit: PantryUnit;
}

/** Ingredientes que hay en casa (misma despensa para Despensa y Compra). */
export interface PantryState {
  owned: string[];
  /** Cantidad disponible por clave canónica de ingrediente. */
  quantities?: Record<string, PantryQuantity>;
}

export interface AppState {
  recipes: Recipe[];
  shopping: ShoppingState;
  pantry: PantryState;
}
