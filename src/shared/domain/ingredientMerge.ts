import type { Ingredient } from './types';
import { formatQuantity } from './amounts';
import { normalizeIngredient } from './ingredients';

type Dimension = 'weight' | 'volume' | 'count';

interface UnitInfo {
  key: string;
  dimension: Dimension;
  /** Factor a la unidad base de su dimensión (g, ml o la propia unidad contable). */
  factor: number;
}

const UNIT_INFOS: Record<string, UnitInfo> = {
  // Peso
  g: { key: 'g', dimension: 'weight', factor: 1 },
  gr: { key: 'g', dimension: 'weight', factor: 1 },
  gramo: { key: 'g', dimension: 'weight', factor: 1 },
  gramos: { key: 'g', dimension: 'weight', factor: 1 },
  kg: { key: 'kg', dimension: 'weight', factor: 1000 },
  kilo: { key: 'kg', dimension: 'weight', factor: 1000 },
  kilos: { key: 'kg', dimension: 'weight', factor: 1000 },
  // Volumen (1 taza = 240 ml, 1 cda = 15 ml, 1 cdta = 5 ml)
  ml: { key: 'ml', dimension: 'volume', factor: 1 },
  mililitro: { key: 'ml', dimension: 'volume', factor: 1 },
  mililitros: { key: 'ml', dimension: 'volume', factor: 1 },
  l: { key: 'l', dimension: 'volume', factor: 1000 },
  litro: { key: 'l', dimension: 'volume', factor: 1000 },
  litros: { key: 'l', dimension: 'volume', factor: 1000 },
  taza: { key: 'taza', dimension: 'volume', factor: 240 },
  tazas: { key: 'taza', dimension: 'volume', factor: 240 },
  cda: { key: 'cda', dimension: 'volume', factor: 15 },
  cdas: { key: 'cda', dimension: 'volume', factor: 15 },
  cdta: { key: 'cdta', dimension: 'volume', factor: 5 },
  cdtas: { key: 'cdta', dimension: 'volume', factor: 5 },
  // Unidades contables
  ud: { key: 'ud', dimension: 'count', factor: 1 },
  uds: { key: 'ud', dimension: 'count', factor: 1 },
  unidad: { key: 'ud', dimension: 'count', factor: 1 },
  unidades: { key: 'ud', dimension: 'count', factor: 1 },
  diente: { key: 'diente', dimension: 'count', factor: 1 },
  dientes: { key: 'diente', dimension: 'count', factor: 1 },
  lata: { key: 'lata', dimension: 'count', factor: 1 },
  latas: { key: 'lata', dimension: 'count', factor: 1 },
  loncha: { key: 'loncha', dimension: 'count', factor: 1 },
  lonchas: { key: 'loncha', dimension: 'count', factor: 1 },
  ramita: { key: 'ramita', dimension: 'count', factor: 1 },
  ramitas: { key: 'ramita', dimension: 'count', factor: 1 },
  manojo: { key: 'manojo', dimension: 'count', factor: 1 },
  manojos: { key: 'manojo', dimension: 'count', factor: 1 },
  sobre: { key: 'sobre', dimension: 'count', factor: 1 },
  sobres: { key: 'sobre', dimension: 'count', factor: 1 },
  pizca: { key: 'pizca', dimension: 'count', factor: 1 },
  pizcas: { key: 'pizca', dimension: 'count', factor: 1 },
  onza: { key: 'onza', dimension: 'count', factor: 1 },
  onzas: { key: 'onza', dimension: 'count', factor: 1 },
  puñado: { key: 'puñado', dimension: 'count', factor: 1 },
  puñados: { key: 'puñado', dimension: 'count', factor: 1 },
  chorro: { key: 'chorro', dimension: 'count', factor: 1 },
  chorros: { key: 'chorro', dimension: 'count', factor: 1 },
  chorrito: { key: 'chorrito', dimension: 'count', factor: 1 },
  chorritos: { key: 'chorrito', dimension: 'count', factor: 1 },
  nuez: { key: 'nuez', dimension: 'count', factor: 1 },
  nueces: { key: 'nuez', dimension: 'count', factor: 1 },
};

const UNIT_LABELS: Record<string, [string, string]> = {
  '': ['', ''],
  g: ['g', 'g'],
  kg: ['kg', 'kg'],
  ml: ['ml', 'ml'],
  l: ['l', 'l'],
  taza: ['taza', 'tazas'],
  cda: ['cda', 'cdas'],
  cdta: ['cdta', 'cdtas'],
  ud: ['ud', 'uds'],
  diente: ['diente', 'dientes'],
  lata: ['lata', 'latas'],
  loncha: ['loncha', 'lonchas'],
  ramita: ['ramita', 'ramitas'],
  manojo: ['manojo', 'manojos'],
  sobre: ['sobre', 'sobres'],
  pizca: ['pizca', 'pizcas'],
  onza: ['onza', 'onzas'],
  puñado: ['puñado', 'puñados'],
  chorro: ['chorro', 'chorros'],
  chorrito: ['chorrito', 'chorritos'],
  nuez: ['nuez', 'nueces'],
};

const FRACTION_GLYPHS: Record<string, number> = {
  '⅛': 1 / 8,
  '¼': 1 / 4,
  '⅓': 1 / 3,
  '½': 1 / 2,
  '⅜': 3 / 8,
  '⅔': 2 / 3,
  '¾': 3 / 4,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
};
const GLYPH_CHARS = Object.keys(FRACTION_GLYPHS).join('');

interface ParsedAmount {
  value: number;
  unit: UnitInfo;
  tail: string;
}

/** Lee una cantidad del catálogo: número/fracción + unidad + texto opcional. */
function parseAmount(amount: string): ParsedAmount | null {
  // «1-⅓ tazas» o «1 -⅓ tazas»: guion entre entero y fracción => número mixto.
  const trimmed = amount
    .trim()
    .replace(new RegExp(`^(\\d+)\\s*[-–—]\\s*(?=\\d+/\\d+|[${GLYPH_CHARS}])`), '$1 ');
  if (!trimmed) return null;

  // «una pizca», «un puñado», «manojo»… cuentan como 1 unidad cualitativa.
  const articleMatch = trimmed.match(/^(un|una)\s+(.+)$/i);
  if (articleMatch) {
    const rest = articleMatch[2].trim();
    const unitMatch = rest.match(/^([^\s]+)(?:\s+(.*))?$/);
    const cleanUnit = (unitMatch?.[1] ?? '').replace(/[.,;]+$/, '').toLowerCase();
    const info = UNIT_INFOS[cleanUnit];
    if (info && info.dimension === 'count') {
      return { value: 1, unit: info, tail: unitMatch?.[2] ?? '' };
    }
  }
  const bareUnit = UNIT_INFOS[trimmed.replace(/[.,;]+$/, '').toLowerCase()];
  if (bareUnit && bareUnit.dimension === 'count') {
    return { value: 1, unit: bareUnit, tail: '' };
  }

  const match = trimmed.match(
    new RegExp(
      `^(\\d+\\s*[${GLYPH_CHARS}]|\\d+\\s+\\d+/\\d+|\\d+/\\d+|[${GLYPH_CHARS}]|\\d+(?:[.,]\\d+)?)\\s*(.*)$`,
    ),
  );
  if (!match) return null;
  const raw = match[1].trim();
  let value: number;
  const glyphMatch = raw.match(new RegExp(`^(\\d*)\\s*([${GLYPH_CHARS}])$`));
  if (glyphMatch) {
    const whole = glyphMatch[1] ? parseInt(glyphMatch[1], 10) : 0;
    value = whole + FRACTION_GLYPHS[glyphMatch[2]];
  } else if (/^\d+\s+\d+\/\d+$/.test(raw)) {
    const [whole, frac] = raw.split(/\s+/);
    const [numerator, denominator] = frac.split('/');
    value = parseInt(whole, 10) + parseInt(numerator, 10) / parseInt(denominator, 10);
  } else if (/^\d+\/\d+$/.test(raw)) {
    const [numerator, denominator] = raw.split('/');
    value = parseInt(numerator, 10) / parseInt(denominator, 10);
  } else {
    value = Number(raw.replace(',', '.'));
  }
  if (!Number.isFinite(value)) return null;

  const rest = (match[2] ?? '').trim();
  const unitMatch = rest.match(/^([^\s]+)(?:\s+(.*))?$/);
  const unitToken = unitMatch?.[1] ?? '';
  const tail = unitMatch?.[2] ?? '';
  const cleanUnit = unitToken.replace(/[.,;]+$/, '').toLowerCase();
  if (cleanUnit && !UNIT_INFOS[cleanUnit]) return null;
  const unit = cleanUnit ? UNIT_INFOS[cleanUnit] : { key: '', dimension: 'count' as const, factor: 1 };
  return { value, unit, tail };
}

/** Partes distintas de un mismo ingrediente (ralladura y zumo, yema y clara…). */
const SUBPART_RE = /(ralladura|zumo|jugo|yema|clara|hojas?|ramas?|piel|cáscara)/i;

const lowercaseMidSentence = (text: string): string =>
  /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

/** Encadena cantidades no sumables: «2 cdas + 150 g», «ralladura de 1 y zumo de 1». */
function chainAmounts(amounts: string[]): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of amounts) {
    const part = raw.trim();
    if (!part) continue;
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(part);
  }
  if (unique.length === 0) return amounts[0]?.trim() ?? '';
  if (unique.length === 1) return unique[0];
  const separator = unique.every((part) => SUBPART_RE.test(part)) ? ' y ' : ' + ';
  return unique
    .map((part, i) => (i === 0 ? part : lowercaseMidSentence(part)))
    .join(separator);
}

function mergedAmount(parsed: ParsedAmount[]): string {
  const first = parsed[0];
  const sameUnit = parsed.every((p) => p.unit.key === first.unit.key);
  const { dimension } = first.unit;

  let unitKey = first.unit.key;
  let total: number;

  if (dimension === 'count' || sameUnit) {
    total = parsed.reduce((sum, p) => sum + p.value, 0);
  } else {
    // Unidades distintas de la misma dimensión: se pasa a la unidad base.
    total = parsed.reduce((sum, p) => sum + p.value * p.unit.factor, 0);
    unitKey = dimension === 'weight' ? 'g' : 'ml';
  }

  const [singular, plural] = UNIT_LABELS[unitKey] ?? [unitKey, unitKey];
  const label = total > 1 ? plural : singular;
  const tail = first.tail;
  return [formatQuantity(total), label, tail].filter(Boolean).join(' ');
}

export interface MergeGroup {
  name: string;
  amounts: string[];
  result: string;
}

export interface IngredientMergeResult {
  ingredients: Ingredient[];
  mergedGroups: MergeGroup[];
  skippedGroups: { name: string; amounts: string[] }[];
}

/**
 * Fusiona líneas de ingredientes repetidas cuando se pueden sumar: mismo
 * nombre normalizado, cantidades numéricas compatibles (misma unidad o
 * unidades convertibles de peso/volumen) y mismo texto adicional. Las que no
 * encajan se dejan tal cual y se devuelven en `skippedGroups`.
 */
export function mergeIngredientsDetailed(ingredients: Ingredient[]): IngredientMergeResult {
  const groups = new Map<string, Ingredient[]>();
  for (const ing of ingredients) {
    const key = normalizeIngredient(ing.name);
    const list = groups.get(key);
    if (list) list.push(ing);
    else groups.set(key, [ing]);
  }

  const mergedById = new Map<string, Ingredient>();
  const removed = new Set<Ingredient>();
  const mergedGroups: MergeGroup[] = [];
  const skippedGroups: { name: string; amounts: string[] }[] = [];

  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const parsed = group.map((ing) => parseAmount(ing.amount));
    const allParsed = parsed.every((p): p is ParsedAmount => Boolean(p));
    let amount: string;
    if (allParsed) {
      const firstParsed = parsed[0];
      const sameDimension = parsed.every((p) => p.unit.dimension === firstParsed.unit.dimension);
      const sameCountUnit =
        firstParsed.unit.dimension === 'count' &&
        parsed.every((p) => p.unit.key === firstParsed.unit.key);
      const sameTails = parsed.every(
        (p) => p.tail.trim().toLowerCase() === firstParsed.tail.trim().toLowerCase(),
      );
      const summable =
        sameDimension && sameTails && (firstParsed.unit.dimension !== 'count' || sameCountUnit);
      amount = summable ? mergedAmount(parsed) : chainAmounts(group.map((g) => g.amount));
    } else {
      amount = chainAmounts(group.map((g) => g.amount));
    }
    if (!amount) {
      skippedGroups.push({ name: group[0].name, amounts: group.map((g) => g.amount) });
      continue;
    }
    const first = group[0];
    mergedById.set(first.name + '::' + first.amount + '::' + first.aisle, { ...first, amount });
    for (const ing of group.slice(1)) removed.add(ing);
    mergedGroups.push({ name: first.name, amounts: group.map((g) => g.amount), result: amount });
  }

  if (mergedGroups.length === 0) {
    return { ingredients, mergedGroups, skippedGroups };
  }

  const result: Ingredient[] = [];
  const emitted = new Set<string>();
  for (const ing of ingredients) {
    if (removed.has(ing)) continue;
    const key = ing.name + '::' + ing.amount + '::' + ing.aisle;
    const merged = mergedById.get(key);
    if (merged) {
      if (emitted.has(key)) continue;
      emitted.add(key);
      result.push(merged);
    } else {
      result.push(ing);
    }
  }
  return { ingredients: result, mergedGroups, skippedGroups };
}

export function mergeIngredients(ingredients: Ingredient[]): Ingredient[] {
  return mergeIngredientsDetailed(ingredients).ingredients;
}
