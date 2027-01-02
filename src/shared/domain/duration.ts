/**
 * Detecta una duración explícita en un paso de receta.
 * Devuelve segundos totales, o null si no hay un tiempo inequívoco.
 *
 * Ejemplos: "5 minutos", "1 hora", "1 hora y 30 minutos", "30 segundos",
 * "2-3 min" (toma el extremo superior), "1 h 15 min".
 */
export interface StepDuration {
  /** Duración en segundos. */
  seconds: number;
  /** Etiqueta corta legible (p. ej. "5 min"). */
  label: string;
}

const HOUR = /\b(\d+(?:[.,]\d+)?)\s*(?:horas?|hrs?|h)(?![\p{L}\p{N}])/giu;
const MIN = /\b(\d+(?:[.,]\d+)?)\s*(?:min(?:uto)?s?)(?![\p{L}\p{N}])/giu;
const SEC = /\b(\d+(?:[.,]\d+)?)\s*(?:seg(?:undo)?s?|s)(?![\p{L}\p{N}])/giu;

// Rango "2-3 minutos" / "2 a 3 minutos" / "2–3 min": capturamos el superior.
const RANGE_MIN = /\b(\d+(?:[.,]\d+)?)\s*(?:a|[-–—])\s*(\d+(?:[.,]\d+)?)\s*(min(?:uto)?s?)(?![\p{L}\p{N}])/iu;
const RANGE_HOUR = /\b(\d+(?:[.,]\d+)?)\s*(?:a|[-–—])\s*(\d+(?:[.,]\d+)?)\s*(horas?|hrs?|h)(?![\p{L}\p{N}])/iu;

function toNum(s: string): number {
  return Number.parseFloat(s.replace(',', '.'));
}

function collectMatches(re: RegExp, text: string): number[] {
  const out: number[] = [];
  let m: RegExpExecArray | null;
  const r = new RegExp(re.source, re.flags);
  while ((m = r.exec(text)) !== null) {
    out.push(toNum(m[1]));
  }
  return out;
}

export function parseStepDuration(text: string): StepDuration | null {
  if (!text) return null;

  // Rangos: normalizamos tomando el extremo superior para la detección.
  let normalized = text;
  const rMin = text.match(RANGE_MIN);
  if (rMin) normalized = normalized.replace(rMin[0], `${rMin[2]} minutos`);
  const rHour = text.match(RANGE_HOUR);
  if (rHour) normalized = normalized.replace(rHour[0], `${rHour[2]} horas`);

  const hours = collectMatches(HOUR, normalized);
  const mins = collectMatches(MIN, normalized);
  const secs = collectMatches(SEC, normalized);

  // Evitar falsos positivos: "200C" no matchea por los patrones (requieren h/min/s).
  // Si no hay ninguna unidad de tiempo, nada.
  if (hours.length === 0 && mins.length === 0 && secs.length === 0) return null;

  // Si hay varias menciones de la misma unidad, tomamos la primera combinación razonable
  // (los pasos suelen tener una sola duración; si hay varias, sumamos no es seguro).
  // Estrategia: usar la primera de cada unidad presente (cubre "1 hora y 30 minutos").
  const h = hours[0] ?? 0;
  const m = mins[0] ?? 0;
  const s = secs[0] ?? 0;

  const total = Math.round(h * 3600 + m * 60 + s);
  if (!Number.isFinite(total) || total <= 0) return null;
  // Límite de seguridad (24 h)
  if (total > 24 * 3600) return null;

  return { seconds: total, label: formatDurationLabel(total) };
}

export function formatDurationLabel(totalSeconds: number): string {
  const total = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0 && m > 0) return `${h} h ${m} min`;
  if (h > 0) return `${h} h`;
  if (m > 0 && s > 0) return `${m} min ${s} s`;
  if (m > 0) return `${m} min`;
  return `${s} s`;
}

/** Formato mm:ss o h:mm:ss para la cuenta atrás. */
export function formatCountdown(totalSeconds: number): string {
  const total = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${h}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}
