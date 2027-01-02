import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const CHANNEL_ID = 'cook-timer';
const ALARM_ID_BASE = 7100;
const ALARM_ID_MAX = 7200;
const SOUND_FILE = 'cook_timer.wav';
const NOTIFICATION_ICON = 'ic_stat_timer';
const ICON_COLOR = '#D9FF00';

let channelReady: Promise<void> | null = null;
let exactRequested = false;

function alarmId(stepIndex: number): number {
  return ALARM_ID_BASE + stepIndex;
}

/** Crea el canal de notificación (sonido/vibración propios) una sola vez por sesión. */
function ensureChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  if (!channelReady) {
    channelReady = (async () => {
      try {
        const { channels } = await LocalNotifications.listChannels();
        if (channels.some((c) => c.id === CHANNEL_ID)) return;
        await LocalNotifications.createChannel({
          id: CHANNEL_ID,
          name: 'Temporizador de cocina',
          description: 'Aviso cuando termina un paso con temporizador en Modo Chef',
          sound: SOUND_FILE,
          importance: 5,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: ICON_COLOR,
        });
      } catch {
        // Si falla el canal, la alarma dentro de la app sigue funcionando.
      }
    })();
  }
  return channelReady;
}

/**
 * Pide permiso de notificaciones (Android 13+) y de alarmas exactas (Android 12+).
 * Se llama al iniciar el primer temporizador, cuando el usuario ya pidió el aviso.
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
  await ensureChannel();
}

export interface CookAlarmPayload {
  stepIndex: number;
  stepNumber: number;
  recipeTitle: string;
  /** Marca de tiempo (ms) a la que debe sonar. */
  endAt: number;
}

/** Programa (o reprograma) la notificación nativa del temporizador de un paso. */
export async function scheduleCookAlarm({
  stepIndex,
  stepNumber,
  recipeTitle,
  endAt,
}: CookAlarmPayload): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (!Number.isFinite(endAt) || endAt <= Date.now()) return;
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
          autoCancel: true,
          foreground: true,
          extra: { stepIndex, kind: 'cook-timer' },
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

/** Cancela las alarmas pendientes de todos los pasos (cambio de receta o cierre de la ficha). */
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
