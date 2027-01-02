import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const ALARM_ID_BASE = 7100;
const ALARM_ID_MAX = 7200;
const NOTIFICATION_ICON = 'ic_stat_timer';
const ICON_COLOR = '#D9FF00';
const ACTION_TYPE_ID = 'cook-timer-actions';

const CHANNEL_ID = 'cook-timer-alarm';
const SOUND_FILE = 'cook_alarm.wav';
const LEGACY_CHANNELS = ['cook-timer', 'cook-timer-chime', 'cook-timer-bell', 'cook-timer-beep'];

let channelReady: Promise<void> | null = null;
let actionsRegistered = false;
let exactRequested = false;

function alarmId(stepIndex: number): number {
  return ALARM_ID_BASE + stepIndex;
}

/** Registra los botones de acción del banner (una sola vez por sesión). */
async function ensureActions(): Promise<void> {
  if (actionsRegistered) return;
  actionsRegistered = true;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: ACTION_TYPE_ID,
          actions: [{ id: 'stop', title: 'Detener', foreground: false }],
        },
      ],
    });
  } catch {
    // Si no se pueden registrar acciones, el banner sigue abriendo la receta.
  }
}

/**
 * Crea el canal de alarma una sola vez. El sonido largo se usa por defecto y el
 * usuario puede cambiarlo desde Ajustes de Android → Notificaciones → Recetarium.
 */
function ensureChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  if (!channelReady) {
    channelReady = (async () => {
      try {
        const { channels } = await LocalNotifications.listChannels();
        const existing = new Set(channels.map((c) => c.id));
        if (!existing.has(CHANNEL_ID)) {
          await LocalNotifications.createChannel({
            id: CHANNEL_ID,
            name: 'Alarma del temporizador',
            description: 'Alarma del temporizador de Modo Chef. Puedes cambiar su sonido aquí.',
            sound: SOUND_FILE,
            importance: 5,
            visibility: 1,
            vibration: true,
            lights: true,
            lightColor: ICON_COLOR,
          });
        }
        // Limpiar canales de versiones anteriores para no duplicar entradas en Ajustes.
        for (const legacy of LEGACY_CHANNELS) {
          if (existing.has(legacy)) {
            await LocalNotifications.deleteChannel({ id: legacy }).catch(() => {});
          }
        }
      } catch {
        // Si falla el canal, la alarma dentro de la app sigue funcionando.
      }
    })();
  }
  return channelReady;
}

/**
 * Pide permisos (notificaciones en Android 13+ y alarmas exactas en Android 12+),
 * registra los botones del banner y prepara el canal de alarma.
 * Se llama en primer plano al iniciar/reanudar un temporizador.
 */
export async function prepareCookAlarm(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const permissions = await LocalNotifications.checkPermissions();
    if (permissions.display !== 'granted') {
      await LocalNotifications.requestPermissions();
    }
  } catch {
    // Permiso denegado o no disponible.
  }
  if (!exactRequested) {
    exactRequested = true;
    try {
      const exact = await LocalNotifications.checkExactNotificationSetting();
      if (exact.exact_alarm !== 'granted') {
        await LocalNotifications.changeExactNotificationSetting();
      }
    } catch {
      // En Android < 12 no aplica; si falla, se programará como alarma inexacta.
    }
  }
  await ensureActions();
  await ensureChannel();
}

export interface CookAlarmPayload {
  recipeId: string;
  stepIndex: number;
  stepNumber: number;
  recipeTitle: string;
  /** Marca de tiempo (ms) a la que debe sonar. */
  endAt: number;
}

/**
 * Programa (o reprograma) la notificación nativa del temporizador de un paso.
 * Solo se invoca cuando la app pasa a segundo plano o se cierra.
 */
export async function scheduleCookAlarm({
  recipeId,
  stepIndex,
  stepNumber,
  recipeTitle,
  endAt,
}: CookAlarmPayload): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (!Number.isFinite(endAt) || endAt <= Date.now()) return;
  await ensureActions();
  await ensureChannel();
  const id = alarmId(stepIndex);
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: '¡Tiempo!',
          body: `Paso ${stepNumber} · ${recipeTitle}`,
          largeBody: `El temporizador del paso ${stepNumber} de «${recipeTitle}» ha terminado.`,
          summaryText: 'Modo Chef',
          channelId: CHANNEL_ID,
          smallIcon: NOTIFICATION_ICON,
          iconColor: ICON_COLOR,
          actionTypeId: ACTION_TYPE_ID,
          autoCancel: true,
          foreground: true,
          extra: { kind: 'cook-timer', recipeId, stepIndex, stepNumber },
          schedule: {
            at: new Date(endAt),
            allowWhileIdle: true,
          },
        },
      ],
    });
  } catch {
    // Sin permiso de alarmas exactas o notificaciones: se mantiene el aviso en la app.
  }
}

/** Cancela la notificación pendiente de un paso (pausa, reinicio o descarte). */
export async function cancelCookAlarm(
  stepIndex: number,
  options: { removeDelivered?: boolean } = {},
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const id = alarmId(stepIndex);
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
  } catch {
    // Nada pendiente que cancelar.
  }
  if (options.removeDelivered) {
    try {
      await LocalNotifications.removeDeliveredNotificationsById({ ids: [id] });
    } catch {
      // No había notificación mostrada.
    }
  }
}

/** Cancela las alarmas pendientes de todos los pasos. */
export async function cancelAllCookAlarms(
  options: { removeDelivered?: boolean } = {},
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { notifications } = await LocalNotifications.getPending();
    const ids = notifications
      .map((n) => n.id)
      .filter((id) => id >= ALARM_ID_BASE && id < ALARM_ID_MAX);
    if (ids.length > 0) {
      await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
    }
  } catch {
    // Sin notificaciones pendientes.
  }
  if (options.removeDelivered) {
    try {
      await LocalNotifications.removeAllDeliveredNotifications();
    } catch {
      // Sin notificaciones mostradas.
    }
  }
}
