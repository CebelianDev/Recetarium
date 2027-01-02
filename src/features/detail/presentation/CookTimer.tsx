import { useState, useSyncExternalStore } from 'react';
import {
  formatCountdown,
  formatDurationLabel,
} from '../../../shared/domain/duration';
import { Icon } from '../../../shared/ui/Icon';
import type { CookTimerState } from './useCookTimers';
import {
  ALARM_SOUNDS,
  getAlarmSound,
  playAlarmPreview,
  setAlarmSound,
  subscribeAlarmSound,
} from '../infrastructure/alarmSound';

const PRESET_MINUTES = [1, 3, 5, 10, 15];
const MIN_SECONDS = 15;
const MAX_SECONDS = 24 * 3600;

function adjustDraft(current: number, direction: 1 | -1): number {
  if (direction > 0) {
    const step = current < 60 ? 15 : 60;
    return Math.min(MAX_SECONDS, current + step);
  }
  if (current <= 60) return Math.max(MIN_SECONDS, current - 15);
  return Math.max(MIN_SECONDS, current - 60);
}

interface CookTimerPillProps {
  /** Texto del paso actual (p. ej. «Paso 1») para la hoja de ajuste. */
  stepLabel: string;
  timer: CookTimerState;
  onStart: (seconds: number) => void;
}

/**
 * Pastilla de tiempo junto al contador del paso (Opción B). Muestra la
 * duración detectada o la cuenta atrás si está en marcha y abre la hoja
 * inferior de ajuste al pulsarla.
 */
export function CookTimerPill({ stepLabel, timer, onStart }: CookTimerPillProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState(timer.total);
  const alarmSound = useSyncExternalStore(subscribeAlarmSound, getAlarmSound, getAlarmSound);

  const openSheet = () => {
    setDraft(timer.total);
    setSheetOpen(true);
  };
  const closeSheet = () => setSheetOpen(false);

  const isReady = timer.status === 'ready';
  const started = timer.status === 'running' || timer.status === 'paused';
  const statusClass =
    timer.status === 'running'
      ? ' running'
      : timer.status === 'paused'
        ? ' paused'
        : timer.status === 'done'
          ? ' done'
          : '';

  return (
    <>
      <button
        type="button"
        className={`cook-pill${statusClass}`}
        aria-label="Abrir temporizador del paso"
        onClick={openSheet}
      >
        <Icon name="timer" size={16} />
        {isReady ? formatDurationLabel(timer.total) : formatCountdown(timer.remaining)}
      </button>

      {sheetOpen && (
        <div className="cook-sheet-backdrop" onClick={closeSheet}>
          <div
            className="cook-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Temporizador del paso"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="cook-sheet-grabber" aria-hidden="true" />
            <div className="cook-sheet-head">
              <span className="cook-sheet-icon">
                <Icon name="timer" size={24} />
              </span>
              <div className="cook-sheet-titles">
                <h3 className="cook-sheet-title">Temporizador</h3>
                <span className="cook-sheet-sub">{stepLabel} · Ajusta el tiempo a tu gusto</span>
              </div>
            </div>

            <div className="cook-sheet-display">
              <span className="cook-sheet-display-cap">Tiempo</span>
              <div className="cook-sheet-display-row">
                <button
                  type="button"
                  className="cook-step-btn"
                  aria-label="Restar tiempo"
                  onClick={() => setDraft((v) => adjustDraft(v, -1))}
                >
                  <Icon name="remove" size={24} />
                </button>
                <span className="cook-sheet-time num" aria-live="polite">
                  {formatCountdown(draft)}
                </span>
                <button
                  type="button"
                  className="cook-step-btn"
                  aria-label="Sumar tiempo"
                  onClick={() => setDraft((v) => adjustDraft(v, 1))}
                >
                  <Icon name="add" size={24} />
                </button>
              </div>
            </div>

            <div className="cook-sheet-presets">
              <span className="cook-sheet-label">Atajos</span>
              <div className="cook-sheet-chips">
                {PRESET_MINUTES.map((min) => {
                  const seconds = min * 60;
                  const active = draft === seconds;
                  return (
                    <button
                      key={min}
                      type="button"
                      className={`chip sm${active ? ' selected' : ''}`}
                      aria-pressed={active}
                      onClick={() => setDraft(seconds)}
                    >
                      {min} min
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cook-sheet-presets">
              <span className="cook-sheet-label">Sonido de la alarma</span>
              <div className="cook-sheet-chips" role="group" aria-label="Sonido de la alarma">
                {ALARM_SOUNDS.map((sound) => {
                  const active = alarmSound === sound.id;
                  return (
                    <button
                      key={sound.id}
                      type="button"
                      className={`chip sm${active ? ' selected' : ''}`}
                      aria-pressed={active}
                      onClick={() => {
                        setAlarmSound(sound.id);
                        playAlarmPreview(sound.id);
                      }}
                    >
                      <Icon name={active ? 'volume_up' : 'notifications'} size={16} />
                      {sound.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cook-sheet-actions">
              <button type="button" className="btn-secondary" onClick={closeSheet}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn-primary cook-sheet-start"
                onClick={() => {
                  onStart(draft);
                  setSheetOpen(false);
                }}
              >
                <Icon name={started ? 'restart_alt' : 'play_arrow'} size={20} />
                {started ? 'Reiniciar' : 'Iniciar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface CookTimerBarProps {
  timer: CookTimerState;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onDismiss: () => void;
}

/**
 * Barra oscura fija encima de Anterior/Siguiente mientras el temporizador
 * está en marcha, en pausa o terminado.
 */
export function CookTimerBar({
  timer,
  onPause,
  onResume,
  onRestart,
  onDismiss,
}: CookTimerBarProps) {
  const isDone = timer.status === 'done';
  const isRunning = timer.status === 'running';
  const progress =
    timer.total > 0 ? Math.max(0, Math.min(100, (timer.remaining / timer.total) * 100)) : 0;
  const caption = isDone ? '¡Tiempo!' : isRunning ? 'En marcha' : 'En pausa';

  return (
    <div
      className={`cook-timer-bar${isDone ? ' is-done' : ''}`}
      role="group"
      aria-label="Temporizador del paso"
      aria-live={isDone ? 'polite' : 'off'}
    >
      <span className="cook-timer-badge">
        <Icon name="timer" size={18} />
      </span>
      <div className="cook-timer-bar-main">
        <div className="cook-timer-bar-top">
          <span className="cook-timer-bar-time">{formatCountdown(timer.remaining)}</span>
          <span className="cook-timer-bar-cap">{caption}</span>
        </div>
        <div
          className="cook-timer-bar-progress"
          role="progressbar"
          aria-label="Tiempo restante"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>
      {isDone ? (
        <>
          <button
            type="button"
            className="cook-bar-btn"
            aria-label="Repetir temporizador"
            onClick={onRestart}
          >
            <Icon name="restart_alt" size={20} />
          </button>
          <button
            type="button"
            className="cook-bar-btn"
            aria-label="Detener alarma"
            onClick={onDismiss}
          >
            <Icon name="stop" size={20} />
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="cook-bar-btn"
            aria-label={isRunning ? 'Pausar temporizador' : 'Reanudar temporizador'}
            onClick={isRunning ? onPause : onResume}
          >
            <Icon name={isRunning ? 'pause' : 'play_arrow'} size={20} />
          </button>
          <button
            type="button"
            className="cook-bar-btn"
            aria-label="Detener temporizador"
            onClick={onDismiss}
          >
            <Icon name="stop" size={20} />
          </button>
        </>
      )}
    </div>
  );
}
