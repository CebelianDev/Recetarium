/** Alarma del temporizador de Modo Chef (web y notificación nativa). */

/** Ciclo de la alarma (se repite mientras no se detenga). */
export const ALARM_LOOP_MS = 2200;

/** Campanilla metálica de temporizador de cocina clásico. */
const BELL_FREQ = 1568;
const PARTIAL_RATIOS = [1, 2.01, 2.76];
const PARTIAL_GAINS = [0.17, 0.08, 0.045];
const STRIKE_DUR = 0.09;
const STRIKE_GAP = 0.07;
const STRIKES_PER_BURST = 11;
const BURST_STARTS = [0, 1.15];

/** Programa un ciclo del patrón con Web Audio: dos ráfagas de campanilla. */
export function playAlarmCycle(ctx: AudioContext | null): void {
  if (!ctx) return;
  try {
    void ctx.resume();
    const start = ctx.currentTime + 0.02;
    for (const burstStart of BURST_STARTS) {
      for (let i = 0; i < STRIKES_PER_BURST; i += 1) {
        const t0 = start + burstStart + i * STRIKE_GAP;
        // Ligero vaivén de afinación entre golpes para imitar el mecanismo.
        const detune = i % 2 === 0 ? 0.996 : 1.004;
        const level = i === 0 ? 1 : 0.86;
        for (let p = 0; p < PARTIAL_RATIOS.length; p += 1) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = BELL_FREQ * detune * PARTIAL_RATIOS[p];
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(level * PARTIAL_GAINS[p], t0 + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + STRIKE_DUR);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + STRIKE_DUR + 0.01);
        }
      }
    }
  } catch {
    // Audio bloqueado: la alarma visual y la vibración siguen funcionando.
  }
}
