/** Patrón de la alarma del temporizador de Modo Chef (web y notificación nativa). */

export interface AlarmTone {
  /** Frecuencia en Hz. */
  freq: number;
  /** Inicio en segundos desde el comienzo del ciclo. */
  at: number;
  /** Duración en segundos. */
  dur: number;
}

/** Ciclo de alarma tipo despertador (se repite mientras no se detenga). */
export const ALARM_LOOP_MS = 1500;

export const ALARM_TONES: AlarmTone[] = [
  { freq: 1000, at: 0, dur: 0.14 },
  { freq: 1000, at: 0.2, dur: 0.14 },
  { freq: 1000, at: 0.4, dur: 0.14 },
  { freq: 1000, at: 0.6, dur: 0.14 },
  { freq: 1000, at: 0.8, dur: 0.14 },
];

/** Programa un ciclo del patrón con Web Audio. */
export function playAlarmCycle(ctx: AudioContext | null): void {
  if (!ctx) return;
  try {
    void ctx.resume();
    const start = ctx.currentTime + 0.02;
    for (const tone of ALARM_TONES) {
      const t0 = start + tone.at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = tone.freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.012);
      gain.gain.setValueAtTime(0.18, t0 + tone.dur - 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + tone.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + tone.dur + 0.02);
    }
  } catch {
    // Audio bloqueado: la alarma visual y la vibración siguen funcionando.
  }
}
