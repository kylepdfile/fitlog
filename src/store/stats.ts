// Numbers worked out from your history: personal bests, weekly totals, streaks.
import { dayKey, e1rm, keyToMs, weekStart } from '@/lib/util';
import type { DayLog, Exercise, ExerciseKind, Workout, WorkoutSet } from './types';

/** Total kg lifted in a workout (weight × reps of every finished set). */
export function workoutVolume(w: Workout) {
  let v = 0;
  for (const e of w.entries) for (const s of e.sets) if (s.done && s.weight && s.reps) v += s.weight * s.reps;
  return v;
}

export interface Best {
  score: number; // what "better" means for this kind of exercise
  set: WorkoutSet;
  date: number;
}

/** How good a set is, depending on the exercise kind. 0 = not counted. */
export function setScore(kind: ExerciseKind, s: WorkoutSet): number {
  if (!s.done) return 0;
  switch (kind) {
    case 'weight':
      return s.weight && s.reps ? e1rm(s.weight, s.reps) : 0;
    case 'bodyweight':
      // Extra weight counts, otherwise more reps is better.
      return s.reps ? (s.weight ? 1000 + e1rm(s.weight, s.reps) : s.reps) : 0;
    case 'time':
      return s.seconds ?? 0;
    case 'cardio':
      return s.distance ?? 0;
  }
}

export function personalBests(workouts: Workout[], kindOf: (id: string) => ExerciseKind): Map<string, Best> {
  const best = new Map<string, Best>();
  for (const w of workouts) {
    for (const e of w.entries) {
      const kind = kindOf(e.exerciseId);
      for (const s of e.sets) {
        const score = setScore(kind, s);
        if (!score) continue;
        const cur = best.get(e.exerciseId);
        if (!cur || score > cur.score) best.set(e.exerciseId, { score, set: s, date: w.end ?? w.start });
      }
    }
  }
  return best;
}

/** How many exercises in `w` beat the previous best. */
export function countNewBests(history: Workout[], w: Workout, kindOf: (id: string) => ExerciseKind) {
  const before = personalBests(history, kindOf);
  let n = 0;
  for (const e of w.entries) {
    const prev = before.get(e.exerciseId);
    if (!prev) continue; // the first time doesn't count as a "new" best
    const kind = kindOf(e.exerciseId);
    if (e.sets.some(s => setScore(kind, s) > prev.score)) n++;
  }
  return n;
}

/** Consecutive weeks (ending this week or last week) with at least one workout. */
export function weekStreak(workouts: Workout[]) {
  const weeks = new Set(workouts.map(w => weekStart(w.end ?? w.start)));
  const WEEK = 7 * 86400000;
  let cur = weekStart(Date.now());
  if (!weeks.has(cur)) cur -= WEEK; // this week isn't over yet, so don't break the streak
  let n = 0;
  // Step back week by week (uses dates, so daylight-saving changes don't matter).
  while (weeks.has(cur)) {
    n++;
    cur = weekStart(cur - WEEK / 2);
  }
  return n;
}

export const exerciseLabelKind = (ex: Exercise) => ex.kind;

// ---------- Day streaks ----------
const DAY = 86400000;

/**
 * Days on which you "showed up": trained, logged food, reached your water goal or reached your step goal.
 * Uses the goals as they are now.
 */
export function activeDays(workouts: Workout[], days: Record<string, DayLog>, goals: { waterGoalMl: number; stepGoal: number }) {
  const set = new Set<string>();
  for (const w of workouts) set.add(dayKey(w.start));
  for (const [k, d] of Object.entries(days)) {
    if (d.food.length || d.waterMl >= goals.waterGoalMl || d.steps >= goals.stepGoal) set.add(k);
  }
  return set;
}

/** Days in a row you showed up, ending today (or yesterday, because today isn't over yet). */
export function dayStreak(active: Set<string>, now = Date.now()) {
  const today = dayKey(now);
  const d = new Date(now);
  d.setHours(12, 0, 0, 0); // midday, so daylight-saving changes never skip a day
  if (!active.has(today)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (active.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return { days: n, todayDone: active.has(today) };
}

/** The longest run of days in a row, ever. */
export function longestDayStreak(active: Set<string>) {
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of [...active].sort()) {
    const ms = keyToMs(k);
    run = prev !== null && Math.round((ms - prev) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = ms;
  }
  return best;
}

/** The longest run of weeks in a row with at least one workout, ever. */
export function longestWeekStreak(workouts: Workout[]) {
  const weeks = [...new Set(workouts.map(w => weekStart(w.end ?? w.start)))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && Math.round((weeks[i] - weeks[i - 1]) / DAY) === 7 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** How many times (counting every workout in order) you beat an earlier best. */
export function countAllBests(workouts: Workout[], kindOf: (id: string) => ExerciseKind) {
  const best = new Map<string, number>();
  let n = 0;
  for (const w of [...workouts].sort((a, b) => a.start - b.start)) {
    for (const e of w.entries) {
      const kind = kindOf(e.exerciseId);
      const top = Math.max(0, ...e.sets.map(s => setScore(kind, s)));
      if (!top) continue;
      const prev = best.get(e.exerciseId);
      if (prev !== undefined && top > prev) n++;
      if (prev === undefined || top > prev) best.set(e.exerciseId, top);
    }
  }
  return n;
}
