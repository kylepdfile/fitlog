// A phone notification for the end of a rest, so the phone buzzes even when it's locked in a pocket.
// (The in-app beep only works while FitLog is on the screen.) Phone app only.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { colors } from '@/theme';

/** Not "fitlog-…", so the reminder planner never cancels it. */
export const REST_ALERT_ID = 'rest-timer';
const CHANNEL = 'rest';

let channelReady = false;
let asked = false;

async function allowed() {
  let p = await Notifications.getPermissionsAsync();
  if (!p.granted && p.canAskAgain && !asked) {
    asked = true; // ask once per app start, never nag during a workout
    if (Platform.OS === 'android' && !channelReady) await makeChannel();
    p = await Notifications.requestPermissionsAsync();
  }
  return p.granted;
}

async function makeChannel() {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: i18n.t('workout.restChannel'),
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 500, 200, 500, 200, 500],
    lightColor: colors.accent,
  });
  channelReady = true;
}

/** Buzz at `endAt` (ms). Replaces any rest alert already waiting. */
export async function scheduleRestAlert(endAt: number) {
  if (Platform.OS === 'web') return;
  try {
    const secs = Math.round((endAt - Date.now()) / 1000);
    if (secs < 2) return cancelRestAlert();
    if (Platform.OS === 'android' && !channelReady) await makeChannel();
    if (!(await allowed())) return;
    await Notifications.dismissNotificationAsync(REST_ALERT_ID).catch(() => {}); // last rest's alert, still in the list
    await Notifications.scheduleNotificationAsync({
      identifier: REST_ALERT_ID,
      content: { title: i18n.t('workout.restOverTitle'), body: i18n.t('workout.restOverBody'), data: { url: '/workout' }, color: colors.accent },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: secs, channelId: CHANNEL },
    });
  } catch {
    // No notification then; the in-app beep still works.
  }
}

export async function cancelRestAlert() {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(REST_ALERT_ID);
    await Notifications.dismissNotificationAsync(REST_ALERT_ID);
  } catch {
    // Nothing waiting.
  }
}
