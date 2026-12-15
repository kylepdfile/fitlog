// Badges you earn by using FitLog. They are worked out from your data every time,
// so they also show up on a new phone after signing in.
import { useMemo } from 'react';

import { dayKey, keyToMs } from '@/lib/util';
import { activeDays, countAllBests, dayStreak, longestDayStreak, longestWeekStreak, weekStreak } from '@/store/stats';
import type { IconName } from '@/components/Icon';
import type { AppData } from '@/store/types';
import { findExercise, useApp, workoutVolume } from '@/store/useApp';

export type BadgeStats = {
  workouts: number;
  dayStreak: number;
  todayDone: boolean;
  bestDayStreak: number;
  weekStreak: number;
  bestWeekStreak: number;
  waterDays: number;
  stepDays: number;
  maxSteps: number;
  foodDays: number;
  totalKg: number;
  bests: number;
  early: number;
  late: number;
  weekends: number;
  weighIns: number;
};

type Data = Pick<AppData, 'workouts' | 'days' | 'bodyWeight' | 'settings' | 'customExercises'>;

export function badgeStats(d: Data, now = Date.now()): BadgeStats {
  const { workouts, days, settings } = d;
  const active = activeDays(workouts, days, settings);
  const streak = dayStreak(active, now);
  const logs = Object.values(days);
  const workoutDays = new Set(workouts.map(w => dayKey(w.start)));
  let weekends = 0;
  for (const k of workoutDays) {
    const ms = keyToMs(k);
    if (new Date(ms).getDay() !== 6) continue; // Saturday…
    const sun = new Date(ms);
    sun.setDate(sun.getDate() + 1);
    if (workoutDays.has(dayKey(sun))) weekends++; // …and the Sunday after it
  }
  const hours = workouts.map(w => new Date(w.start).getHours());
  return {
    workouts: workouts.length,
    dayStreak: streak.days,
    todayDone: streak.todayDone,
    bestDayStreak: longestDayStreak(active),
    weekStreak: weekStreak(workouts),
    bestWeekStreak: longestWeekStreak(workouts),
    waterDays: logs.filter(l => l.waterMl >= settings.waterGoalMl).length,
    stepDays: logs.filter(l => l.steps >= settings.stepGoal).length,
    maxSteps: Math.max(0, ...logs.map(l => l.steps)),
    foodDays: logs.filter(l => l.food.length > 0).length,
    totalKg: workouts.reduce((a, w) => a + workoutVolume(w), 0),
    bests: countAllBests(workouts, id => findExercise(id, d.customExercises).kind),
    early: hours.filter(h => h >= 4 && h < 7).length,
    late: hours.filter(h => h >= 21 || h < 4).length,
    weekends,
    weighIns: d.bodyWeight.length,
  };
}

export type BadgeId =
  | 'firstWorkout' | 'workouts10' | 'workouts50' | 'workouts100'
  | 'streak3' | 'streak7' | 'streak30' | 'weeks4' | 'weeks12'
  | 'water7' | 'stepGoal' | 'steps20k' | 'food7' | 'weighIn5'
  | 'liftCar' | 'liftElephant' | 'liftWhale'
  | 'firstBest' | 'bests10' | 'earlyBird' | 'nightOwl' | 'weekend';

export type Badge = {
  id: BadgeId;
  emoji: string;
  icon: IconName;
  /** How far you are, and how far you need to get. */
  value: (s: BadgeStats) => number;
  goal: number;
  /** Shown as a weight (in the user's unit) instead of a plain number. */
  kg?: boolean;
};

export const BADGES: Badge[] = [
  { id: 'firstWorkout', emoji: '🏋️', icon: 'workout', value: s => s.workouts, goal: 1 },
  { id: 'workouts10', emoji: '💪', icon: 'medal', value: s => s.workouts, goal: 10 },
  { id: 'workouts50', emoji: '🦾', icon: 'premium', value: s => s.workouts, goal: 50 },
  { id: 'workouts100', emoji: '👑', icon: 'diamond', value: s => s.workouts, goal: 100 },
  { id: 'streak3', emoji: '🔥', icon: 'fire', value: s => s.bestDayStreak, goal: 3 },
  { id: 'streak7', emoji: '⚡', icon: 'bolt', value: s => s.bestDayStreak, goal: 7 },
  { id: 'streak30', emoji: '🌋', icon: 'hot', value: s => s.bestDayStreak, goal: 30 },
  { id: 'weeks4', emoji: '📅', icon: 'calendar', value: s => s.bestWeekStreak, goal: 4 },
  { id: 'weeks12', emoji: '🗓️', icon: 'calendarDone', value: s => s.bestWeekStreak, goal: 12 },
  { id: 'firstBest', emoji: '🏆', icon: 'trophy', value: s => s.bests, goal: 1 },
  { id: 'bests10', emoji: '🥇', icon: 'star', value: s => s.bests, goal: 10 },
  { id: 'liftCar', emoji: '🚗', icon: 'car', value: s => s.totalKg, goal: 1_000, kg: true },
  { id: 'liftElephant', emoji: '🐘', icon: 'paw', value: s => s.totalKg, goal: 6_000, kg: true },
  { id: 'liftWhale', emoji: '🐋', icon: 'waves', value: s => s.totalKg, goal: 150_000, kg: true },
  { id: 'water7', emoji: '💧', icon: 'water', value: s => s.waterDays, goal: 7 },
  { id: 'stepGoal', emoji: '👟', icon: 'steps', value: s => s.stepDays, goal: 1 },
  { id: 'steps20k', emoji: '🚀', icon: 'rocket', value: s => s.maxSteps, goal: 20_000 },
  { id: 'food7', emoji: '🍽️', icon: 'food', value: s => s.foodDays, goal: 7 },
  { id: 'weighIn5', emoji: '⚖️', icon: 'scale', value: s => s.weighIns, goal: 5 },
  { id: 'earlyBird', emoji: '🌅', icon: 'sunrise', value: s => s.early, goal: 1 },
  { id: 'nightOwl', emoji: '🦉', icon: 'moon', value: s => s.late, goal: 1 },
  { id: 'weekend', emoji: '⚔️', icon: 'flag', value: s => s.weekends, goal: 1 },
];

export const badgeById = (id: string) => BADGES.find(b => b.id === id);
export const isEarned = (b: Badge, s: BadgeStats) => b.value(s) >= b.goal;

/** Everything needed for streaks and badges, kept up to date with the app's data. */
export function useBadgeStats(now?: number) {
  const workouts = useApp(s => s.workouts);
  const days = useApp(s => s.days);
  const bodyWeight = useApp(s => s.bodyWeight);
  const settings = useApp(s => s.settings);
  const customExercises = useApp(s => s.customExercises);
  return useMemo(
    () => badgeStats({ workouts, days, bodyWeight, settings, customExercises }, now),
    [workouts, days, bodyWeight, settings, customExercises, now],
  );
}
