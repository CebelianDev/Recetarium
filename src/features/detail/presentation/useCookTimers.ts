import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import {
  cancelAllCookAlarms,
  cancelCookAlarm,
  prepareCookAlarm,
  scheduleCookAlarm,
} from '../infrastructure/cookAlarm';
import { getAlarmSound, playAlarmPattern } from '../infrastructure/alarmSound';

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

/**
 * Temporizadores por paso de Modo Chef. Cada paso (índice) puede tener el suyo;
 * el estado se guarda aquí para que siga corriendo al cambiar de paso o cerrar el overlay
 * mientras la página de detalle siga montada.
 */
export function useCookTimers(recipeId: string, recipeTitle = '', steps: string[] = []) {
  const [timers, setTimers] = useState<TimerMap>({});
  const timersRef = useRef<TimerMap>({});
  const recipeRef = useRef({ id: recipeId, title: recipeTitle, steps });
  const appActiveRef = useRef(true);
  const audioRef = useRef<AudioContext | null>(null);
  const notifiedRef = useRef<Set<number>>(new Set());

  recipeRef.current = { id: recipeId, title: recipeTitle, steps };

  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);

  // Notificación nativa solo con la app en segundo plano o cerrada; en primer plano
  // manda la alarma propia de la app (sonido + vibración + barra «¡Tiempo!»).
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    let handle: PluginListenerHandle | undefined;

    const syncNativeAlarms = (isActive: boolean) => {
      appActiveRef.current = isActive;
      if (isActive) {
        // Al volver a primer plano, los temporizadores siguen en la app: quitar nativas.
        for (const [key, timer] of Object.entries(timersRef.current)) {
          if (timer.status === 'running' && timer.endAt !== null && timer.endAt <= Date.now()) {
            // Ya venció mientras estaba en segundo plano: la notificación nativa ya avisó,
            // así que no repetimos el pitido dentro de la app.
            notifiedRef.current.add(Number(key));
          }
        }
        void cancelAllCookAlarms();
        return;
      }
      for (const [key, timer] of Object.entries(timersRef.current)) {
        if (timer.status === 'running' && timer.endAt !== null) {
          const stepIndex = Number(key);
          void scheduleCookAlarm({
            recipeId: recipeRef.current.id,
            stepIndex,
            stepNumber: stepIndex + 1,
            recipeTitle: recipeRef.current.title,
            endAt: timer.endAt,
          });
        }
      }
    };

    CapacitorApp.getState()
      .then((state) => {
        if (!cancelled) appActiveRef.current = state.isActive;
      })
      .catch(() => {});
    CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      syncNativeAlarms(isActive);
    }).then((h) => {
      if (cancelled) h.remove();
      else handle = h;
    });

    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, []);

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
        playAlarmPattern(audioRef.current, getAlarmSound());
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
      void prepareCookAlarm();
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
      void prepareCookAlarm();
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
