// Keeps reminders up to date (when settings or today's progress change, and when the app
// comes back to the front) and opens the right page when a reminder is tapped.
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { useApp } from '@/store/useApp';
import { REST_ALERT_ID } from '@/timers/restAlert';

import { syncReminders } from './schedule';
import { useReminders } from './useReminders';

if (Platform.OS !== 'web') {
  // Show reminders even while FitLog is open.
  Notifications.setNotificationHandler({
    handleNotification: async n => {
      // The rest alert is for when FitLog isn't on screen; inside the app the timer beeps instead.
      const show = n.request.identifier !== REST_ALERT_ID;
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
}

export function ReminderEngine() {
  return Platform.OS === 'web' ? null : <PhoneReminderEngine />;
}

function PhoneReminderEngine() {
  const reminders = useReminders();
  const days = useApp(s => s.days);
  const workouts = useApp(s => s.workouts);
  const active = useApp(s => s.active);
  const settings = useApp(s => s.settings);
  const challenges = useApp(s => s.challenges);

  // Plan again shortly after anything that could change what should be shown.
  useEffect(() => {
    const t = setTimeout(() => void syncReminders(), 1500);
    return () => clearTimeout(t);
  }, [reminders, days, workouts, active, settings, challenges]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') void syncReminders();
    });
    return () => sub.remove();
  }, []);

  // Tapping a reminder opens the matching page.
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const key = `${response.notification.request.identifier}@${response.notification.date}`;
    if (handled.current === key) return;
    handled.current = key;
    const url = response.notification.request.content.data?.url;
    if (typeof url === 'string') router.navigate(url as Href);
    void Notifications.clearLastNotificationResponseAsync();
  }, [response]);

  return null;
}
