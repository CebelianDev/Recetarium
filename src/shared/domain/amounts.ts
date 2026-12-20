/**
 * Escala una cantidad textual de ingrediente ("400 g", "2 uds", "1 manojo")
 * por un factor de raciones. Las unidades contables (uds, cdas, manojos...)
 * se redondean hacia arriba a enteros para no comprar de menos; el peso y el
 * volumen mantienen decimales. Si no se reconoce un número, devuelve el texto
 * original para no romper cantidades libres ("al gusto").
 */
export function scaleAmount(amount: string, factor: number): string {
  if (!Number.isFinite(factor) || factor <= 0) return amount;

  const match = amount.match(/^\s*(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!match) return amount;

  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value)) return amount;

  const rawUnit = match[2].trim();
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

/** Nombre con un decimal como máximo y coma decimal ("1,5"). */
export function formatQuantity(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return String(rounded).replace('.', ',');
}

/** Factor de escalado entre las raciones deseadas y las de la receta. */
export function servingsFactor(servings: number, recipePortions: number): number {
  if (!Number.isFinite(servings) || servings <= 0) return 1;
  if (!Number.isFinite(recipePortions) || recipePortions <= 0) return 1;
  return servings / recipePortions;
}
