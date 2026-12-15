// Celebrates when a challenge is finished or a record goal is reached, once each, wherever you are in the app.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useGoalText } from '@/components/challenges/RecordsPane';
import { toast } from '@/components/ui';
import { findExercise, useApp } from '@/store/useApp';
import { useNow } from '@/timers/useTimers';

import { challengeStatus } from './challenges';
import { goalStatus } from './records';

type Seen = { ids: string[]; started: boolean; done: boolean };
const useSeen = create<Seen>()(
  persist((): Seen => ({ ids: [], started: false, done: false }), {
    name: 'fitlog-celebrated',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: s => ({ ids: s.ids, started: s.started }),
    onRehydrateStorage: () => () => useSeen.setState({ done: true }),
  }),
);

export function ChallengeEngine() {
  const { t } = useTranslation();
  const goalText = useGoalText();
  const now = useNow(true, 60_000);
  const hydrated = useApp(s => s.hydrated);
  const workouts = useApp(s => s.workouts);
  const days = useApp(s => s.days);
  const settings = useApp(s => s.settings);
  const custom = useApp(s => s.customExercises);
  const challenges = useApp(s => s.challenges);
  const goals = useApp(s => s.recordGoals);
  const seenReady = useSeen(s => s.done);

  const reached = useMemo(() => {
    const data = { workouts, days, settings, customExercises: custom };
    const out: { id: string; text: string }[] = [];
    for (const c of challenges ?? []) if (challengeStatus(c, data, now).finished) out.push({ id: 'c:' + c.id, text: t('challenges.finishedToast', { name: c.name }) });
    for (const g of goals ?? []) if (goalStatus(g, findExercise(g.exerciseId, custom).kind, workouts).done) out.push({ id: 'g:' + g.id, text: t('records.reachedToast', { goal: goalText(g) }) });
    return out;
  }, [challenges, goals, workouts, days, settings, custom, now, t, goalText]);

  useEffect(() => {
    if (!hydrated || !seenReady) return;
    const { ids, started } = useSeen.getState();
    const fresh = reached.filter(r => !ids.includes(r.id));
    if (!fresh.length && started) return;
    // The first time (or after an update), what's already done counts as seen: no surprise pop-ups.
    if (started) {
      toast(fresh.map(r => r.text).join('\n'));
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    useSeen.setState({ ids: [...ids, ...fresh.map(r => r.id)], started: true });
  }, [reached, hydrated, seenReady]);

  return null;
}
