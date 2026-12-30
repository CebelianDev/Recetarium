/**
 * Escala una cantidad textual de ingrediente ("400 g", "2 uds", "1 ½ cdas",
 * "½ cdta") por un factor de raciones. Con las raciones originales (factor 1)
 * devuelve el texto tal cual; al cambiar las raciones redondea a medidas de
 * cocina razonables (ml/g a múltiplos de 5/10/25, tazas a fracciones de
 * cocina, cdas/cdtas a medios y unidades contables a enteros).
 */
export function scaleAmount(amount: string, factor: number): string {
  if (!Number.isFinite(factor) || factor <= 0) return amount;
  if (factor === 1) return amount;

  const parsed = parseLeadingQuantity(amount);
  if (!parsed) return amount;

  const { value, rest } = parsed;
  const trimmedRest = rest.trim();
  const unitMatch = trimmedRest.match(/^([^\s]+)(?:\s+(.*))?$/);
  const rawUnit = unitMatch?.[1] ?? '';
  const tail = unitMatch?.[2] ?? '';
  const unitKey = rawUnit.toLowerCase();

  const scaledValue = roundScaledQuantity(value * factor, unitKey);
  const scaled = formatQuantity(scaledValue);
  const unit = unitKey ? pluralizeUnit(rawUnit, scaledValue) : '';
  const suffix = [unit, tail].filter(Boolean).join(' ');
  return suffix ? `${scaled} ${suffix}` : scaled;
}

/** Unidades que no se pueden partir: siempre se redondean hacia arriba a enteros. */
const COUNT_UNITS = new Set([
  'ud',
  'uds',
  'unidad',
  'unidades',
  'manojo',
  'manojos',
  'sobre',
  'sobres',
  'pizca',
  'pizcas',
  'diente',
  'dientes',
  'lata',
  'latas',
  'loncha',
  'lonchas',
  'ramita',
  'ramitas',
]);

/** Unidades que se pueden partir a la mitad (cucharadas y cucharaditas). */
const HALF_UNITS = new Set(['cda', 'cdas', 'cdta', 'cdtas']);

/** Fracciones de taza medibles en cocina. */
const CUP_FRACTIONS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1];

function roundToStep(value: number, step: number): number {
  const rounded = Math.round(value / step) * step;
  return value > 0 ? Math.max(step, rounded) : 0;
}

/** Fracción de taza más cercana (¼, ⅓, ½, ⅔, ¾ o entera). */
function roundCups(value: number): number {
  const whole = Math.floor(value);
  const frac = value - whole;
  let best = CUP_FRACTIONS[0];
  for (const candidate of CUP_FRACTIONS) {
    if (Math.abs(frac - candidate) < Math.abs(frac - best)) best = candidate;
  }
  const result = whole + best;
  return value > 0 ? Math.max(1 / 4, result) : 0;
}

/** Redondeo a medidas razonables según la unidad, solo al escalar raciones. */
function roundScaledQuantity(value: number, unit: string): number {
  if (!Number.isFinite(value) || value <= 0) return value;
  if (COUNT_UNITS.has(unit)) return Math.ceil(value);
  if (HALF_UNITS.has(unit)) return roundToStep(value, 0.5);
  if (unit === 'taza' || unit === 'tazas') return roundCups(value);
  if (unit === 'l' || unit === 'litro' || unit === 'litros') return roundToStep(value, 0.25);
  if (unit === 'kg' || unit === 'kilo' || unit === 'kilos') return roundToStep(value, 0.25);
  if (unit === 'ml' || unit === 'mililitro' || unit === 'mililitros') {
    return roundToStep(value, value < 100 ? 5 : value <= 500 ? 10 : 25);
  }
  if (unit === 'g' || unit === 'gr' || unit === 'gramo' || unit === 'gramos') {
    return roundToStep(value, value < 100 ? 5 : value <= 500 ? 10 : 25);
  }
  return value;
}

/** Plurales sencillos para las unidades habituales al escalar. */
const UNIT_PLURALS: Record<string, string> = {
  ud: 'uds',
  unidad: 'unidades',
  taza: 'tazas',
  cda: 'cdas',
  cdta: 'cdtas',
  manojo: 'manojos',
  sobre: 'sobres',
  pizca: 'pizcas',
  diente: 'dientes',
  lata: 'latas',
  loncha: 'lonchas',
  ramita: 'ramitas',
};

function pluralizeUnit(rawUnit: string, value: number): string {
  if (value <= 1) return rawUnit;
  return UNIT_PLURALS[rawUnit.toLowerCase()] ?? rawUnit;
}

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

const VALUE_TO_GLYPH: [number, string][] = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [1 / 2, '½'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [7 / 8, '⅞'],
];

/** Lee la cantidad inicial: «1½», «1 ½», «1 1/2», «1/2», «½», «1,5», «2». */
function parseLeadingQuantity(amount: string): { value: number; rest: string } | null {
  const match = amount.match(
    new RegExp(
      `^\\s*(\\d+\\s*[${GLYPH_CHARS}]|\\d+\\s+\\d+/\\d+|\\d+/\\d+|[${GLYPH_CHARS}]|\\d+(?:[.,]\\d+)?)\\s*(.*)$`,
    ),
  );
  if (!match) return null;
  const raw = match[1].trim();
  const rest = match[2] ?? '';

  const glyphMatch = raw.match(new RegExp(`^(\\d*)\\s*([${GLYPH_CHARS}])$`));
  if (glyphMatch) {
    const whole = glyphMatch[1] ? parseInt(glyphMatch[1], 10) : 0;
    return { value: whole + FRACTION_GLYPHS[glyphMatch[2]], rest };
  }
  const mixed = raw.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    return {
      value: parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10),
      rest,
    };
  }
  const frac = raw.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    return { value: parseInt(frac[1], 10) / parseInt(frac[2], 10), rest };
  }
  const value = Number(raw.replace(',', '.'));
  return Number.isFinite(value) ? { value, rest } : null;
}

/**
 * Formatea una cantidad: enteros tal cual; si la parte fraccionaria encaja
 * con un glifo (¼, ½, ⅓…) se usa glifo pegado («1½»); si no, un decimal con
 * coma («1,5»).
 */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  const whole = Math.floor(value);
  const frac = value - whole;
  if (frac < 0.02) return String(whole);
  for (const [fracValue, glyph] of VALUE_TO_GLYPH) {
    if (Math.abs(frac - fracValue) < 0.02) {
      // Con espacio («1 ½»): pegado («1½») se lee como «11/2».
      return whole > 0 ? `${whole} ${glyph}` : glyph;
    }
  }
  if (Math.abs(frac - 1) < 0.02) return String(whole + 1);
  const rounded = Math.round(value * 10) / 10;
  return String(rounded).replace('.', ',');
}

/** Factor de escalado entre las raciones deseadas y las de la receta. */
export function servingsFactor(servings: number, recipePortions: number): number {
  if (!Number.isFinite(servings) || servings <= 0) return 1;
  if (!Number.isFinite(recipePortions) || recipePortions <= 0) return 1;
  return servings / recipePortions;
}
