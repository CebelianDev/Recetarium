import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cancelAllCookAlarms,
  cancelCookAlarm,
  prepareCookAlarm,
  scheduleCookAlarm,
} from '../infrastructure/cookAlarm';

export type CookTimerStatus = 'ready' | 'running' | 'paused' | 'done';

export interface CookTimerState {
  /** Duración configurada en segundos. */
  total: number;
  /** Segundos restantes (se congela al pausar). */
  remaining: number;
  status: CookTimerStatus;
  /** Marca de tiempo (ms) en la que termina si está en marcha. */
  endAt: number | null;
}

type TimerMap = Record<number, CookTimerState>;

const TICK_MS = 250;
const MIN_SECONDS = 15;
const MAX_SECONDS = 24 * 3600;

function clampSeconds(value: number): number {
  if (!Number.isFinite(value)) return MIN_SECONDS;
  return Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(value)));
}

function playAlarm(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    void ctx.resume();
    const start = ctx.currentTime + 0.02;
    const pattern = [880, 880, 880, 1046.5];
    pattern.forEach((freq, i) => {
      const t0 = start + i * 0.45;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });
  } catch {
    // Si el navegador/WebView bloquea el audio, queda el aviso visual y la vibración.
  }
}

/**
 * Temporizadores por paso de Modo Chef. Cada paso (índice) puede tener el suyo;
 * el estado se guarda aquí para que siga corriendo al cambiar de paso o cerrar el overlay
 * mientras la página de detalle siga montada.
 */
export function useCookTimers(recipeId: string, recipeTitle = '', steps: string[] = []) {
  const [timers, setTimers] = useState<TimerMap>({});
  const timersRef = useRef<TimerMap>({});
  const recipeRef = useRef({ title: recipeTitle, steps });
  const audioRef = useRef<AudioContext | null>(null);
  const notifiedRef = useRef<Set<number>>(new Set());

  recipeRef.current = { title: recipeTitle, steps };

  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  const ensureAudio = useCallback(() => {
    try {
      if (audioRef.current) {
        void audioRef.current.resume?.();
        return audioRef.current;
      }
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        audioRef.current = new Ctor();
        void audioRef.current.resume?.();
      }
    } catch {
      // Sin audio disponible.
    }
    return audioRef.current;
  }, []);

  // Al cambiar de receta o cerrar la ficha se descartan temporizadores y alarmas nativas.
  useEffect(() => {
    setTimers({});
    notifiedRef.current.clear();
    return () => {
      void cancelAllCookAlarms({ removeDelivered: true });
    };
  }, [recipeId]);

  useEffect(
    () => () => {
      void audioRef.current?.close();
      audioRef.current = null;
    },
    [],
  );

  const anyRunning = Object.values(timers).some((t) => t.status === 'running');

  useEffect(() => {
    if (!anyRunning) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setTimers((prev) => {
        let changed = false;
        const next: TimerMap = {};
        for (const [key, timer] of Object.entries(prev)) {
          const index = Number(key);
          if (timer.status === 'running' && timer.endAt !== null) {
            const ms = timer.endAt - now;
            if (ms <= 0) {
              next[index] = { ...timer, remaining: 0, status: 'done', endAt: null };
              changed = true;
            } else {
              const rem = Math.ceil(ms / 1000);
              if (rem !== timer.remaining) {
                next[index] = { ...timer, remaining: rem };
                changed = true;
              } else {
                next[index] = timer;
              }
            }
          } else {
            next[index] = timer;
          }
        }
        return changed ? next : prev;
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [anyRunning]);

  // Dispara la alarma una sola vez por cada temporizador que pasa a estado "done".
  useEffect(() => {
    for (const key of Array.from(notifiedRef.current)) {
      const t = timers[key];
      if (!t || t.status !== 'done') notifiedRef.current.delete(key);
    }
    for (const [key, timer] of Object.entries(timers)) {
      const index = Number(key);
      if (timer.status === 'done' && !notifiedRef.current.has(index)) {
        notifiedRef.current.add(index);
        playAlarm(audioRef.current);
        try {
          navigator.vibrate?.([300, 150, 300, 150, 600]);
        } catch {
          // Vibración no disponible.
        }
      }
    }
  }, [timers]);

  const start = useCallback(
    (stepIndex: number, seconds: number) => {
      const total = clampSeconds(seconds);
      const endAt = Date.now() + total * 1000;
      ensureAudio();
      notifiedRef.current.delete(stepIndex);
      void prepareCookAlarm().then(() =>
        scheduleCookAlarm({
          stepIndex,
          stepNumber: stepIndex + 1,
          recipeTitle: recipeRef.current.title,
          endAt,
        }),
      );
      setTimers((prev) => ({
        ...prev,
        [stepIndex]: {
          total,
          remaining: total,
          status: 'running',
          endAt,
        },
      }));
    },
    [ensureAudio],
  );

  const pause = useCallback((stepIndex: number) => {
    void cancelCookAlarm(stepIndex);
    setTimers((prev) => {
      const timer = prev[stepIndex];
      if (!timer || timer.status !== 'running') return prev;
      const remaining =
        timer.endAt !== null
          ? Math.max(1, Math.ceil((timer.endAt - Date.now()) / 1000))
          : timer.remaining;
      return {
        ...prev,
        [stepIndex]: { ...timer, remaining, status: 'paused', endAt: null },
      };
    });
  }, []);

  const resume = useCallback(
    (stepIndex: number) => {
      const timer = timersRef.current[stepIndex];
      if (!timer || timer.status !== 'paused') return;
      const endAt = Date.now() + Math.max(1, timer.remaining) * 1000;
      ensureAudio();
      void prepareCookAlarm().then(() =>
        scheduleCookAlarm({
          stepIndex,
          stepNumber: stepIndex + 1,
          recipeTitle: recipeRef.current.title,
          endAt,
        }),
      );
      setTimers((prev) => {
        const current = prev[stepIndex];
        if (!current || current.status !== 'paused') return prev;
        return {
          ...prev,
          [stepIndex]: { ...current, status: 'running', endAt },
        };
      });
    },
    [ensureAudio],
  );

  const reset = useCallback((stepIndex: number) => {
    notifiedRef.current.delete(stepIndex);
    void cancelCookAlarm(stepIndex, { removeDelivered: true });
    setTimers((prev) => {
      const timer = prev[stepIndex];
      if (!timer) return prev;
      return {
        ...prev,
        [stepIndex]: { ...timer, remaining: timer.total, status: 'ready', endAt: null },
      };
    });
  }, []);

  const dismiss = useCallback((stepIndex: number) => {
    notifiedRef.current.delete(stepIndex);
    void cancelCookAlarm(stepIndex, { removeDelivered: true });
    setTimers((prev) => {
      if (!(stepIndex in prev)) return prev;
      const next = { ...prev };
      delete next[stepIndex];
      return next;
    });
  }, []);

  const getTimer = useCallback(
    (stepIndex: number, defaultSeconds: number): CookTimerState => {
      const existing = timers[stepIndex];
      if (existing) return existing;
      const total = clampSeconds(defaultSeconds);
      return { total, remaining: total, status: 'ready', endAt: null };
    },
    [timers],
  );

  return { getTimer, start, pause, resume, reset, dismiss };
}
