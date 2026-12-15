// Starting workouts, shared by the Today, Workout and Plans screens.
import { router } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { toast } from '@/components/ui';
import type { Exercise, WorkoutEntry, WorkoutSet } from '@/store/types';
import { findExercise, lastSetsFor, useApp } from '@/store/useApp';
import { uid } from './util';

/** A new exercise block for a workout, pre-filled with what you did last time. */
export function newEntry(ex: Exercise, sets = ex.kind === 'cardio' ? 1 : 3, target?: number): WorkoutEntry {
  const prev = lastSetsFor(useApp.getState().workouts, ex.id);
  const list: WorkoutSet[] = [];
  for (let i = 0; i < sets; i++) {
    const p = prev[i] ?? prev[prev.length - 1];
    const s: WorkoutSet = { done: false };
    if (ex.kind === 'weight' || ex.kind === 'bodyweight') {
      s.weight = p?.weight;
      s.reps = target ?? p?.reps;
    } else if (ex.kind === 'time') {
      s.seconds = target ?? p?.seconds;
    } else {
      s.distance = p?.distance;
      s.seconds = target ? target * 60 : p?.seconds;
    }
    list.push(s);
  }
  return { id: uid(), exerciseId: ex.id, sets: list };
}

/** A plan day's name and exercise blocks, ready to start (undefined if the plan or day is gone). */
export function planDayWorkout(planId: string, dayId: string) {
  const { plans, customExercises } = useApp.getState();
  const day = plans.find(p => p.id === planId)?.days.find(d => d.id === dayId);
  if (!day) return undefined;
  return { name: day.name, entries: day.items.map(it => newEntry(findExercise(it.exerciseId, customExercises), it.sets, it.reps)) };
}

export function useStartWorkout() {
  const { t } = useTranslation();
  const start = useCallback(
    (name: string, entries: WorkoutEntry[], planId?: string, dayId?: string) => {
      const ok = useApp.getState().startWorkout(name, entries, planId, dayId);
      if (!ok) toast(t('workout.alreadyActive'));
      router.navigate('/(tabs)/workout');
    },
    [t],
  );
  const startPlanDay = useCallback(
    (planId: string, dayId: string) => {
      const day = planDayWorkout(planId, dayId);
      if (day) start(day.name, day.entries, planId, dayId);
    },
    [start],
  );
  const startEmpty = useCallback(() => start(t('workout.defaultName'), []), [start, t]);
  return { startPlanDay, startEmpty };
}
