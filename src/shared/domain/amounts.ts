/**
 * Escala una cantidad textual de ingrediente ("400 g", "2 uds", "1 ½ cdas",
 * "½ cdta") por un factor de raciones. Las unidades contables (uds, cdas,
 * manojos...) se redondean hacia arriba a enteros para no comprar de menos;
 * el peso y el volumen mantienen decimales. Si no se reconoce un número,
 * devuelve el texto original para no romper cantidades libres ("al gusto").
 *
 * Las fracciones se muestran siempre con glifos («¼», «½», «1 ½»), igual que
 * vienen normalizadas del catálogo importado.
 */
export function scaleAmount(amount: string, factor: number): string {
  if (!Number.isFinite(factor) || factor <= 0) return amount;

  const parsed = parseLeadingQuantity(amount);
  if (!parsed) return amount;

  const { value, rest } = parsed;
  const rawUnit = rest.trim();
  const unit = value * factor > 1 ? (UNIT_PLURALS[rawUnit] ?? rawUnit) : rawUnit;
  const scaledValue = isCountUnit(rawUnit) ? Math.ceil(value * factor) : value * factor;
  const scaled = formatQuantity(scaledValue);
  return unit ? `${scaled} ${unit}` : scaled;
}

/** Unidades que no se pueden partir: siempre se redondean hacia arriba a enteros. */
const COUNT_UNITS = new Set([
  'ud',
  'uds',
  'unidad',
  'unidades',
  'cda',
  'cdas',
  'cdta',
  'cdtas',
  'manojo',
  'manojos',
  'sobre',
  'sobres',
  'pizca',
  'pizcas',
]);

function isCountUnit(unit: string): boolean {
  return COUNT_UNITS.has(unit.toLowerCase());
}

/** Plurales sencillos para las unidades habituales al escalar hacia arriba. */
const UNIT_PLURALS: Record<string, string> = {
  ud: 'uds',
  cda: 'cdas',
  manojo: 'manojos',
  sobre: 'sobres',
  pizca: 'pizcas',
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
