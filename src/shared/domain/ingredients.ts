import {
  PANTRY_UNITS,
  type PantryQuantity,
  type PantryState,
  type PantryUnit,
} from './types';
import { formatQuantity } from './amounts';

/**
 * Normaliza un nombre de ingrediente para compararlo o buscar:
 * minúsculas, sin tildes, sin signos y con espacios simples.
 */
export function normalizeIngredient(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Alias de cocina: nombres que en casa son el mismo ingrediente aunque la
 * receta los escriba distinto (marca, variedad o forma de nombrarlo).
 * Las claves y los valores van normalizados.
 */
const INGREDIENT_ALIASES: Record<string, string> = {
  huevo: 'huevos',
  huevos: 'huevos',
  'huevo campero': 'huevos',
  'huevos camperos': 'huevos',
  aceite: 'aceite de oliva',
  'aceite de oliva': 'aceite de oliva',
  'aceite de oliva virgen extra': 'aceite de oliva',
  'aceite de oliva suave': 'aceite de oliva',
  'tomate triturado': 'tomate triturado',
  'tomate triturado natural': 'tomate triturado',
  'queso parmesano': 'queso parmesano',
  'queso parmesano rallado': 'queso parmesano',
  parmesano: 'queso parmesano',
  limon: 'limon',
  limones: 'limon',
  'limones frescos': 'limon',
  albahaca: 'albahaca',
  'albahaca fresca': 'albahaca',
  tagliatelle: 'tagliatelle',
  tagliatelles: 'tagliatelle',
  'tagliatelle frescos': 'tagliatelle',
  naranja: 'naranja',
  naranjas: 'naranja',
  harina: 'harina',
  'harina de trigo': 'harina',
  nata: 'nata',
  'nata para cocinar': 'nata',
  'diente de ajo y comino': 'ajo y comino',
  'dientes de ajo y comino': 'ajo y comino',
  'ajo y comino': 'ajo y comino',
  'semillas de calabaza': 'semillas de calabaza',
  'semillas de calabaza tostadas': 'semillas de calabaza',
  nuez: 'nuez',
  nueces: 'nuez',
};

/** Etiqueta amigable para los ingredientes conocidos. */
const CANONICAL_LABELS: Record<string, string> = {
  huevos: 'Huevos',
  'aceite de oliva': 'Aceite de oliva',
  'tomate triturado': 'Tomate triturado',
  'queso parmesano': 'Queso parmesano',
  limon: 'Limones',
  albahaca: 'Albahaca',
  tagliatelle: 'Tagliatelle',
  naranja: 'Naranjas',
  harina: 'Harina de trigo',
  nata: 'Nata para cocinar',
  'ajo y comino': 'Ajo y comino',
  'semillas de calabaza': 'Semillas de calabaza',
  calabaza: 'Calabaza',
  cebolla: 'Cebolla',
  patata: 'Patata',
  'pimiento rojo asado': 'Pimiento rojo asado',
  'caldo de verduras': 'Caldo de verduras',
  azucar: 'Azúcar',
  'levadura quimica': 'Levadura química',
  sal: 'Sal',
  pan: 'Pan',
};

function singularize(normalized: string): string {
  if (normalized.length > 3 && normalized.endsWith('s') && !normalized.endsWith('ss')) {
    return normalized.slice(0, -1);
  }
  return normalized;
}

/** Clave canónica para emparejar ingredientes (con alias de cocina). */
export function canonicalIngredientKey(name: string): string {
  const normalized = normalizeIngredient(name);
  if (!normalized) return '';
  const alias = INGREDIENT_ALIASES[normalized];
  if (alias) return alias;
  return singularize(normalized);
}

/** Primer carácter en mayúscula, respetando el resto del texto. */
export function capitalizeIngredient(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toLocaleUpperCase('es') + trimmed.slice(1);
}

/** Etiqueta visible para un ingrediente del catálogo o producto propio. */
export function ingredientDisplayLabel(name: string): string {
  const key = canonicalIngredientKey(name);
  return CANONICAL_LABELS[key] ?? capitalizeIngredient(name);
}

function sameIngredient(a: string, b: string): boolean {
  const keyA = canonicalIngredientKey(a);
  const keyB = canonicalIngredientKey(b);
  return Boolean(keyA) && keyA === keyB;
}

/** ¿La despensa contiene este ingrediente (por nombre o alias)? */
export function isIngredientOwned(owned: string[], name: string): boolean {
  return owned.some((item) => sameIngredient(item, name));
}

/** Añade un ingrediente a la despensa de forma idempotente. */
export function addOwnedIngredient(owned: string[], name: string): string[] {
  const trimmed = name.trim();
  if (!trimmed || isIngredientOwned(owned, trimmed)) return owned;
  return [...owned, trimmed];
}

/** Quita de la despensa todas las entradas que correspondan al ingrediente. */
export function removeOwnedIngredient(owned: string[], name: string): string[] {
  const next = owned.filter((item) => !sameIngredient(item, name));
  return next.length === owned.length ? owned : next;
}

/** Marca o desmarca un ingrediente de la despensa. */
export function toggleOwnedIngredient(owned: string[], name: string): string[] {
  if (isIngredientOwned(owned, name)) return removeOwnedIngredient(owned, name);
  return addOwnedIngredient(owned, name);
}

/** Etiquetas singular/plural de cada unidad de despensa. */
const PANTRY_UNIT_LABELS: Record<PantryUnit, [string, string]> = {
  uds: ['ud', 'uds'],
  g: ['g', 'g'],
  kg: ['kg', 'kg'],
  ml: ['ml', 'ml'],
  l: ['l', 'l'],
  cdas: ['cda', 'cdas'],
  cdtas: ['cdta', 'cdtas'],
  manojos: ['manojo', 'manojos'],
  sobres: ['sobre', 'sobres'],
  pizcas: ['pizca', 'pizcas'],
};

export const PANTRY_UNIT_OPTIONS = PANTRY_UNITS.map((value) => ({
  value,
  label: PANTRY_UNIT_LABELS[value][1],
}));

export function isPantryUnit(value: unknown): value is PantryUnit {
  return typeof value === 'string' && (PANTRY_UNITS as readonly string[]).includes(value);
}

/** Texto visible de una cantidad de despensa ("1,5 kg", "12 uds"). */
export function formatPantryQuantity(quantity: PantryQuantity): string {
  const [, plural] = PANTRY_UNIT_LABELS[quantity.unit];
  const label = quantity.value === 1 ? PANTRY_UNIT_LABELS[quantity.unit][0] : plural;
  return `${formatQuantity(quantity.value)} ${label}`;
}

/** Deduce la unidad habitual de un ingrediente a partir de la cantidad de una receta. */
export function suggestPantryUnit(amount: string): PantryUnit | undefined {
  const match = amount.match(/^\s*\d+(?:[.,]\d+)?\s*(.+?)\s*$/);
  if (!match) return undefined;
  const unit = normalizeIngredient(match[1]);
  const map: Record<string, PantryUnit> = {
    ud: 'uds',
    uds: 'uds',
    unidad: 'uds',
    unidades: 'uds',
    g: 'g',
    gr: 'g',
    gramo: 'g',
    gramos: 'g',
    kg: 'kg',
    kilo: 'kg',
    kilos: 'kg',
    ml: 'ml',
    l: 'l',
    litro: 'l',
    litros: 'l',
    cda: 'cdas',
    cdas: 'cdas',
    cucharada: 'cdas',
    cucharadas: 'cdas',
    cdta: 'cdtas',
    cdtas: 'cdtas',
    cucharadita: 'cdtas',
    cucharaditas: 'cdtas',
    manojo: 'manojos',
    manojos: 'manojos',
    sobre: 'sobres',
    sobres: 'sobres',
    pizca: 'pizcas',
    pizcas: 'pizcas',
  };
  return map[unit];
}

/** Limpia y valida las cantidades guardadas en la despensa. */
export function sanitizePantryQuantities(
  raw: unknown,
  owned?: string[],
): Record<string, PantryQuantity> {
  if (!raw || typeof raw !== 'object') return {};
  const allowed = owned
    ? new Set(owned.map((name) => canonicalIngredientKey(name)).filter(Boolean))
    : null;
  const result: Record<string, PantryQuantity> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key || (allowed && !allowed.has(key))) continue;
    if (!value || typeof value !== 'object') continue;
    const candidate = value as Partial<PantryQuantity>;
    const numeric = typeof candidate.value === 'number' ? candidate.value : Number(candidate.value);
    if (!Number.isFinite(numeric) || numeric <= 0 || !isPantryUnit(candidate.unit)) continue;
    result[key] = {
      value: Math.round(numeric * 100) / 100,
      unit: candidate.unit,
    };
  }
  return result;
}

export function getPantryQuantity(
  pantry: PantryState,
  name: string,
): PantryQuantity | undefined {
  const key = canonicalIngredientKey(name);
  return key ? pantry.quantities?.[key] : undefined;
}

/** Fija o borra la cantidad de un ingrediente en la despensa. */
export function withPantryQuantity(
  pantry: PantryState,
  name: string,
  quantity: PantryQuantity | null,
): PantryState {
  const key = canonicalIngredientKey(name);
  if (!key) return pantry;
  const quantities: Record<string, PantryQuantity> = { ...pantry.quantities };
  if (quantity) quantities[key] = quantity;
  else delete quantities[key];
  return { ...pantry, quantities };
}

/** Quita las cantidades de ingredientes que ya no están en la despensa. */
export function prunePantryQuantities(pantry: PantryState): PantryState {
  const quantities = pantry.quantities ?? {};
  const keys = Object.keys(quantities);
  if (keys.length === 0) return pantry;
  const ownedKeys = new Set(
    pantry.owned.map((name) => canonicalIngredientKey(name)).filter(Boolean),
  );
  const next: Record<string, PantryQuantity> = {};
  let changed = false;
  for (const key of keys) {
    if (ownedKeys.has(key)) next[key] = quantities[key];
    else changed = true;
  }
  return changed ? { ...pantry, quantities: next } : pantry;
}
