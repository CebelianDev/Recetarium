/**
 * Capitaliza la primera letra de un título sin tocar el resto.
 * Respeta signos de apertura y comillas iniciales (¿¡"«'…).
 */
export function capitalizeTitle(title: string): string {
  const trimmed = title.trim();
  const match = trimmed.match(/^([¿¡"'«(]*)(\p{Ll})/u);
  if (!match) return trimmed;
  const [, prefix, first] = match;
  return prefix + first.toLocaleUpperCase('es') + trimmed.slice(match[0].length);
}
