// Numbers worked out from your history: personal bests, weekly totals, streaks.
import { e1rm, weekStart } from '@/lib/util';
import type { Exercise, ExerciseKind, Workout, WorkoutSet } from './types';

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
