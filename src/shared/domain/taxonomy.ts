import type { Category, Recipe } from './types';

/**
 * Taxonomía por facetas de las recetas. Cada etiqueta se guarda como
 * «faceta:valor» (p. ej. `momento:desayuno`, `dieta:vegano`) para que una
 * receta pueda aparecer en varias filas de Inicio y en varios filtros de
 * Explorar a la vez. Es la fuente única: la usan Inicio, Explorar, el
 * formulario de crear y (en la Fase 2) el importador del catálogo externo.
 */
export type FacetId = 'momento' | 'dieta' | 'dulce' | 'cocina' | 'temporada' | 'tipo';

export interface FacetValue {
  value: string;
  label: string;
}

export interface Facet {
  id: FacetId;
  label: string;
  values: FacetValue[];
}

export const FACETS: Facet[] = [
  {
    id: 'momento',
    label: 'Momento del día',
    values: [
      { value: 'desayuno', label: 'Desayunos' },
      { value: 'almuerzo', label: 'Almuerzos' },
      { value: 'comida', label: 'Comidas' },
      { value: 'merienda', label: 'Meriendas' },
      { value: 'cena', label: 'Cenas' },
    ],
  },
  {
    id: 'dieta',
    label: 'Dieta y estilo',
    values: [
      { value: 'vegetariana', label: 'Vegetarianas' },
      { value: 'vegana', label: 'Veganas' },
      { value: 'keto', label: 'Keto' },
      { value: 'sin-gluten', label: 'Sin gluten' },
    ],
  },
  {
    id: 'dulce',
    label: 'Dulces',
    values: [
      { value: 'postre', label: 'Postres' },
      { value: 'reposteria', label: 'Repostería' },
      { value: 'bolleria', label: 'Bollería' },
      { value: 'pasteleria', label: 'Pastelería' },
      { value: 'helados', label: 'Helados' },
    ],
  },
  {
    id: 'cocina',
    label: 'Cocina del mundo',
    values: [
      { value: 'espanola', label: 'Española' },
      { value: 'italiana', label: 'Italiana' },
      { value: 'mexicana', label: 'Mexicana' },
      { value: 'japonesa', label: 'Japonesa' },
      { value: 'asiatica', label: 'Asiática' },
      { value: 'mediterranea', label: 'Mediterránea' },
      { value: 'americana', label: 'Americana' },
      { value: 'francesa', label: 'Francesa' },
      { value: 'india', label: 'India' },
    ],
  },
  {
    id: 'temporada',
    label: 'Temporada',
    values: [
      { value: 'primavera', label: 'Primavera' },
      { value: 'verano', label: 'Verano' },
      { value: 'otono', label: 'Otoño' },
      { value: 'invierno', label: 'Invierno' },
    ],
  },
  {
    id: 'tipo',
    label: 'Tipo de plato',
    values: [
      { value: 'entrantes', label: 'Entrantes' },
      { value: 'sopas', label: 'Sopas y cremas' },
      { value: 'ensaladas', label: 'Ensaladas' },
      { value: 'pasta', label: 'Pasta y arroces' },
      { value: 'guisos', label: 'Guisos' },
    ],
  },
];

/**
 * Estilos derivados del tiempo/dificultad: no se guardan como etiqueta,
 * se calculan al filtrar (la misma regla sirve en Inicio y en Explorar).
 */
export const ESTILO_TAGS: FacetValue[] = [
  { value: 'rapida', label: 'Rápidas (≤20 min)' },
  { value: 'laboriosa', label: 'Laboriosas (+45 min)' },
  { value: 'facil', label: 'Fáciles' },
];

export function makeTag(facet: FacetId, value: string): string {
  return `${facet}:${value}`;
}

export function facetOf(tag: string): string {
  return tag.split(':')[0] ?? '';
}

/** Etiqueta legible de una etiqueta guardada, o ella misma si no está en la taxonomía. */
export function tagLabel(tag: string): string {
  const [facet, value] = tag.split(':');
  const found = FACETS.find((f) => f.id === facet)?.values.find((v) => v.value === value);
  return found?.label ?? value ?? tag;
}

/** Estación del hemisferio norte para un mes (0-11). */
export function seasonForMonth(month: number): string {
  if (month >= 2 && month <= 4) return 'temporada:primavera';
  if (month >= 5 && month <= 7) return 'temporada:verano';
  if (month >= 8 && month <= 10) return 'temporada:otono';
  return 'temporada:invierno';
}

export function currentSeasonTag(now = new Date()): string {
  return seasonForMonth(now.getMonth());
}

/** ¿Cumple la receta el filtro indicado? Acepta etiquetas reales y estilos derivados. */
export function recipeMatchesTag(recipe: Recipe, tag: string): boolean {
  if (tag === 'estilo:rapida') return recipe.minutes <= 20;
  if (tag === 'estilo:laboriosa') return recipe.minutes > 45 || recipe.difficulty === 'Elaborada';
  if (tag === 'estilo:facil') return recipe.difficulty === 'Fácil';
  return (recipe.tags ?? []).includes(tag);
}

/** Etiquetas mínimas derivadas de la categoría principal (migración y altas antiguas). */
export function deriveTagsFromCategory(category: Category): string[] {
  switch (category) {
    case 'Desayunos':
      return [makeTag('momento', 'desayuno')];
    case 'Almuerzos':
      return [makeTag('momento', 'almuerzo'), makeTag('momento', 'comida')];
    case 'Sopas y cremas':
      return [makeTag('tipo', 'sopas'), makeTag('momento', 'comida'), makeTag('momento', 'cena')];
    case 'Postres':
      return [makeTag('dulce', 'postre'), makeTag('momento', 'merienda')];
    case 'Vegano':
      return [
        makeTag('dieta', 'vegana'),
        makeTag('dieta', 'vegetariana'),
        makeTag('momento', 'comida'),
        makeTag('momento', 'cena'),
      ];
    default:
      return [];
  }
}
