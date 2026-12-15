// Puts the planned reminders into the phone's notification schedule (phone app only).
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { useApp } from '@/store/useApp';
import { colors } from '@/theme';

import { pickMessage, planReminders, remindedChallenges } from './plan';
import { anyReminderOn, useReminders, type Coach } from './useReminders';

const CHANNEL = 'reminders';
/** Every planned reminder's id starts with this, so we never touch other notifications. */
const PREFIX = 'fitlog-';
/** iPhones only keep 64 waiting notifications per app. */
const MAX = Platform.OS === 'ios' ? 60 : 150;

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: i18n.t('reminders.channel'),
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 150, 100, 150],
    lightColor: colors.accent,
  });
}

/** Asks the phone to allow notifications (only asks if it still can). */
export async function askNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureChannel(); // Android only shows the question once a channel exists
  let p = await Notifications.getPermissionsAsync();
  if (!p.granted && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
  useReminders.setState({ blocked: !p.granted });
  return p.granted;
}

let lastSig: string | null = null;
let running: Promise<void> | null = null;
let again = false;

/** Brings the phone's schedule in line with the settings and today's progress. Safe to call often. */
export function syncReminders(): Promise<void> {
  if (Platform.OS === 'web' || !useReminders.persist.hasHydrated()) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } catch {
      lastSig = null; // try again next time
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Android: whether reminders can be delivered at the exact minute ("Alarms & reminders" permission). */
async function canBeOnTime() {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return true;
  }
}

/** Opens the phone's "Alarms & reminders" setting so reminders arrive right on time. */
export async function askOnTimePermission(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.requestExactAlarmPermissionsAsync();
  } catch {
    // older phones don't need it
  }
  await syncReminders();
}

async function syncOnce() {
  const r = useReminders.getState();
  const app = useApp.getState();
  let plan = anyReminderOn(r) || remindedChallenges(app).length ? planReminders(r, app).slice(0, MAX) : [];
  const onTime = await canBeOnTime();
  if (r.onTime !== onTime) useReminders.setState({ onTime });
  if (plan.length) {
    const ok = (await Notifications.getPermissionsAsync()).granted;
    if (r.blocked === ok) useReminders.setState({ blocked: !ok });
    if (!ok) plan = [];
  }
  // Alarms set before the permission changed must be set again to use it.
  const sig = `${onTime}|` + plan.map(p => `${p.id}@${p.at}:${p.title}`).join('|');
  if (sig === lastSig) return;

  await ensureChannel();
  const wanted = new Set(plan.map(p => p.id));
  const waiting = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    waiting
      .filter(n => n.identifier.startsWith(PREFIX) && !wanted.has(n.identifier))
      .map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  for (const p of plan) {
    // Using the same id again replaces the old one, so nothing shows twice.
    await Notifications.scheduleNotificationAsync({
      identifier: p.id,
      content: { title: p.title, body: p.body, data: { url: p.url }, color: colors.accent },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: CHANNEL },
    });
  }
  lastSig = sig;
}

/** Shows a sample reminder from the chosen coach in a few seconds. */
export async function sendTestReminder(coach: Coach): Promise<boolean> {
  if (!(await askNotificationPermission())) return false;
  const m = pickMessage(coach, 'test', String(Date.now()));
  await Notifications.scheduleNotificationAsync({
    content: { title: m.title, body: m.body, data: { url: '/reminders' }, color: colors.accent },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL },
  });
  return true;
}
