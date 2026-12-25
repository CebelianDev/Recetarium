const FRACTION_RE = /([¼½¾⅓⅔⅛⅜⅝⅞])/;

/**
 * Pinta un texto de cantidad resaltando los glifos de fracción a mayor
 * tamaño (los glifos unicode de por sí se ven pequeños junto a las cifras).
 */
export function FractionText({ text }: { text: string }) {
  const parts = text.split(FRACTION_RE);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) =>
        FRACTION_RE.test(part) ? (
          <span key={i} className="frac-glyph">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
