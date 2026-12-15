// "Your week": the numbers for one week (Monday to Sunday), compared with the week before.
import { challengeStatus } from '@/challenges/challenges';
import { newRecordsBetween } from '@/challenges/records';
import { dayKey, weekStart } from '@/lib/util';
import type { AppData, ExerciseKind, WorkoutSet } from '@/store/types';
import { workoutVolume } from '@/store/stats';

type Data = Pick<AppData, 'workouts' | 'days' | 'settings' | 'customExercises' | 'challenges'>;

export interface WeekNumbers {
  start: number;
  workouts: number;
  kg: number;
  /** Average steps on the days that have steps. */
  steps: number;
  /** Days with food logged that landed within 10% of the calorie goal. */
  foodDays: number;
  /** Days of this week so far (7 for past weeks). */
  daysSoFar: number;
  records: { exerciseId: string; set: WorkoutSet }[];
  challengesDone: string[];
  bestStepDay: { key: string; steps: number } | null;
}

/** Monday 00:00 of the week `back` weeks before the week of `now`. */
export function weekStartBack(now: number, back: number) {
  const d = new Date(weekStart(now));
  d.setDate(d.getDate() - back * 7);
  return d.getTime();
}

/** `days` limits the week to its first few days (to compare this week so far with the same days last week). */
export function weekNumbers(data: Data, start: number, kindOf: (id: string) => ExerciseKind, now = Date.now(), days = 7): WeekNumbers {
  const endD = new Date(start);
  endD.setDate(endD.getDate() + days);
  const end = endD.getTime();
  const ws = data.workouts.filter(w => (w.end ?? w.start) >= start && (w.end ?? w.start) < end);
  let stepSum = 0;
  let stepDays = 0;
  let foodDays = 0;
  let daysSoFar = 0;
  let bestStepDay: WeekNumbers['bestStepDay'] = null;
  const goal = data.settings.calorieGoal;
  const today = dayKey(now);
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const key = dayKey(d);
    if (key > today) break;
    daysSoFar++;
    const day = data.days[key];
    if (!day) continue;
    if (day.steps > 0) {
      stepSum += day.steps;
      stepDays++;
      if (!bestStepDay || day.steps > bestStepDay.steps) bestStepDay = { key, steps: day.steps };
    }
    const kcal = day.food.reduce((a, f) => a + f.kcal, 0);
    if (day.food.length && goal > 0 && Math.abs(kcal - goal) <= goal * 0.1) foodDays++;
  }
  const weekKeys = [dayKey(start), dayKey(end - 1)];
  const challengesDone = (data.challenges ?? [])
    .filter(c => {
      const s = challengeStatus(c, data, now);
      return s.finishedOn && s.finishedOn >= weekKeys[0] && s.finishedOn <= weekKeys[1];
    })
    .map(c => c.name);
  return {
    start,
    workouts: ws.length,
    kg: ws.reduce((a, w) => a + workoutVolume(w), 0),
    steps: stepDays ? Math.round(stepSum / stepDays) : 0,
    foodDays,
    daysSoFar,
    records: newRecordsBetween(data.workouts, kindOf, start, end),
    challengesDone,
    bestStepDay,
  };
}

/** A change shown under a number: "+1", "+8%", "same". Percent for big numbers like kg. */
export function change(now: number, before: number, percent = false, fmt: (n: number) => string = String): { text: string; up: boolean | null } {
  if (Math.round(now) === Math.round(before)) return { text: 'same', up: null };
  if (percent) {
    if (!before) return { text: '+100%', up: true };
    const p = Math.round(((now - before) / before) * 100);
    if (p === 0) return { text: 'same', up: null };
    return { text: `${p > 0 ? '+' : '−'}${Math.abs(p)}%`, up: p > 0 };
  }
  const d = Math.round(now - before);
  return { text: `${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}`, up: d > 0 };
}
