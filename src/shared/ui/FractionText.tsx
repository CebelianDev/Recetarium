const FRACTION_RE = /([¼½¾⅓⅔⅛⅜⅝⅞])/;

/** Glifos unicode → numerador/denominador para pintarlos con un diseño propio. */
const FRACTIONS: Record<string, [string, string, string]> = {
  '⅛': ['1', '8', 'un octavo'],
  '¼': ['1', '4', 'un cuarto'],
  '⅓': ['1', '3', 'un tercio'],
  '½': ['1', '2', 'un medio'],
  '⅜': ['3', '8', 'tres octavos'],
  '⅔': ['2', '3', 'dos tercios'],
  '¾': ['3', '4', 'tres cuartos'],
  '⅝': ['5', '8', 'cinco octavos'],
  '⅞': ['7', '8', 'siete octavos'],
};

/**
 * Pinta las fracciones unicode (¼, ½, ⅓…) siempre igual, con numerador
 * elevado, barra diagonal y denominador bajado, sea cual sea la fuente.
 */
export function FractionText({ text }: { text: string }) {
  const parts = text.split(FRACTION_RE);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) => {
        const fraction = FRACTIONS[part];
        if (!fraction) return <span key={i}>{part}</span>;
        const [numerator, denominator, label] = fraction;
        return (
          <span key={i} className="frac" role="img" aria-label={label}>
            <span className="frac-n" aria-hidden="true">
              {numerator}
            </span>
            <span className="frac-s" aria-hidden="true" />
            <span className="frac-d" aria-hidden="true">
              {denominator}
            </span>
          </span>
        );
      })}
    </>
  );
}
