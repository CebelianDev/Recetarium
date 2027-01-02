/** Sonidos de alarma del temporizador de Modo Chef (web y notificación nativa). */

export type AlarmSoundId = 'chime' | 'bell' | 'beep';

export interface AlarmTone {
  /** Frecuencia en Hz. */
  freq: number;
  /** Inicio en segundos desde el comienzo del patrón. */
  at: number;
  /** Duración en segundos. */
  dur: number;
}

export interface AlarmSoundOption {
  id: AlarmSoundId;
  label: string;
  tones: AlarmTone[];
}

export const ALARM_SOUNDS: AlarmSoundOption[] = [
  {
    id: 'chime',
    label: 'Timbre',
    tones: [
      { freq: 880, at: 0, dur: 0.34 },
      { freq: 880, at: 0.45, dur: 0.34 },
      { freq: 880, at: 0.9, dur: 0.34 },
      { freq: 1046.5, at: 1.35, dur: 0.5 },
    ],
  },
  {
    id: 'bell',
    label: 'Campana',
    tones: [
      { freq: 1318.5, at: 0, dur: 0.75 },
      { freq: 1046.5, at: 0.55, dur: 0.85 },
      { freq: 880, at: 1.15, dur: 1.0 },
    ],
  },
  {
    id: 'beep',
    label: 'Bip',
    tones: [
      { freq: 1200, at: 0, dur: 0.12 },
      { freq: 1200, at: 0.2, dur: 0.12 },
      { freq: 1200, at: 0.4, dur: 0.12 },
      { freq: 1600, at: 0.65, dur: 0.22 },
    ],
  },
];

const STORAGE_KEY = 'recetarium.cookAlarmSound';
const listeners = new Set<() => void>();

function isAlarmSound(value: unknown): value is AlarmSoundId {
  return value === 'chime' || value === 'bell' || value === 'beep';
}

function readStoredSound(): AlarmSoundId {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isAlarmSound(stored)) return stored;
  } catch {
    // Almacenamiento no disponible.
  }
  return 'chime';
}

let currentSound: AlarmSoundId = readStoredSound();

export function getAlarmSound(): AlarmSoundId {
  return currentSound;
}

export function setAlarmSound(id: AlarmSoundId): void {
  if (id === currentSound) return;
  currentSound = id;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Sin persistencia: se mantiene durante la sesión.
  }
  for (const listener of listeners) listener();
}

export function subscribeAlarmSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAlarmSoundOption(id: AlarmSoundId): AlarmSoundOption {
  return ALARM_SOUNDS.find((option) => option.id === id) ?? ALARM_SOUNDS[0];
}

/** Reproduce el patrón con Web Audio. Silencioso si el navegador/WebView bloquea el audio. */
export function playAlarmPattern(ctx: AudioContext | null, id: AlarmSoundId): void {
  if (!ctx) return;
  try {
    void ctx.resume();
    const option = getAlarmSoundOption(id);
    const start = ctx.currentTime + 0.02;
    for (const tone of option.tones) {
      const t0 = start + tone.at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = tone.freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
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

/** Preescucha para la hoja de ajuste (crea un contexto temporal y lo cierra). */
export function playAlarmPreview(id: AlarmSoundId): void {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    playAlarmPattern(ctx, id);
    const option = getAlarmSoundOption(id);
    const total = option.tones.reduce((max, t) => Math.max(max, t.at + t.dur), 0);
    window.setTimeout(() => {
      void ctx.close();
    }, (total + 0.3) * 1000);
  } catch {
    // Sin audio disponible.
  }
}
