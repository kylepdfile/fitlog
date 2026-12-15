// Record goals ("bench press 100 kg × 5", "5 km under 25 minutes"): how close your best is, from your workouts.
import { dayKey } from '@/lib/util';
import { personalBests, setScore } from '@/store/stats';
import type { ExerciseKind, RecordGoal, Workout, WorkoutSet } from '@/store/types';

export interface GoalStatus {
  /** 0–1 */
  progress: number;
  done: boolean;
  /** The day it was reached. */
  doneOn?: string;
  /** Your best set that counts towards this goal. */
  best?: WorkoutSet;
}

/** Whether one set reaches the goal. */
export function setReaches(kind: ExerciseKind, g: RecordGoal, s: WorkoutSet) {
  if (!s.done) return false;
  switch (kind) {
    case 'weight':
      return (s.reps ?? 0) >= (g.reps ?? 1) && (s.weight ?? 0) >= (g.weight ?? 0);
    case 'bodyweight':
      return (s.reps ?? 0) >= (g.reps ?? 1) && (s.weight ?? 0) >= (g.weight ?? 0);
    case 'time':
      return (s.seconds ?? 0) >= (g.seconds ?? 0);
    case 'cardio':
      return (s.distance ?? 0) >= (g.distance ?? 0) && (!g.seconds || (!!s.seconds && s.seconds <= g.seconds));
  }
}

/** How close one set is to the goal (0–1). */
function closeness(kind: ExerciseKind, g: RecordGoal, s: WorkoutSet) {
  if (!s.done) return 0;
  switch (kind) {
    case 'weight':
      // Only sets with enough reps count towards the weight.
      return (s.reps ?? 0) >= (g.reps ?? 1) && g.weight ? (s.weight ?? 0) / g.weight : 0;
    case 'bodyweight':
      if (g.weight) return (s.reps ?? 0) >= (g.reps ?? 1) ? (s.weight ?? 0) / g.weight : 0;
      return g.reps ? (s.reps ?? 0) / g.reps : 0;
    case 'time':
      return g.seconds ? (s.seconds ?? 0) / g.seconds : 0;
    case 'cardio': {
      if (!g.distance) return 0;
      const far = (s.distance ?? 0) / g.distance;
      if (far < 1 || !g.seconds) return Math.min(far, g.seconds ? 0.99 : 1);
      // Far enough: how close the time is.
      return s.seconds ? g.seconds / s.seconds : 0;
    }
  }
}

export function goalStatus(g: RecordGoal, kind: ExerciseKind, workouts: Workout[]): GoalStatus {
  let progress = 0;
  let best: WorkoutSet | undefined;
  for (const w of workouts) {
    for (const e of w.entries) {
      if (e.exerciseId !== g.exerciseId) continue;
      for (const s of e.sets) {
        if (setReaches(kind, g, s)) return { progress: 1, done: true, doneOn: dayKey(w.end ?? w.start), best: s };
        const c = closeness(kind, g, s);
        if (c > progress) {
          progress = c;
          best = s;
        }
      }
    }
  }
  return { progress: Math.min(0.99, progress), done: false, best };
}

/** Your records, with the newest first. `fresh` = set in the last 7 days and better than what you did before. */
export function myRecords(workouts: Workout[], kindOf: (id: string) => ExerciseKind, now = Date.now()) {
  const bests = personalBests(workouts, kindOf);
  const weekAgo = now - 7 * 86400000;
  const before = personalBests(
    workouts.filter(w => (w.end ?? w.start) < weekAgo),
    kindOf,
  );
  return [...bests.entries()]
    .map(([exerciseId, b]) => ({ exerciseId, best: b, fresh: b.date >= weekAgo && before.has(exerciseId) && b.score > before.get(exerciseId)!.score }))
    .sort((a, b) => b.best.date - a.best.date);
}

/** Records set in a time window that beat what you'd done before it (your first time doesn't count). */
export function newRecordsBetween(workouts: Workout[], kindOf: (id: string) => ExerciseKind, from: number, to: number) {
  const before = personalBests(
    workouts.filter(w => (w.end ?? w.start) < from),
    kindOf,
  );
  const out = new Map<string, WorkoutSet>();
  const best = new Map<string, number>();
  for (const w of workouts) {
    const at = w.end ?? w.start;
    if (at < from || at >= to) continue;
    for (const e of w.entries) {
      const prev = before.get(e.exerciseId);
      if (!prev) continue;
      const kind = kindOf(e.exerciseId);
      for (const s of e.sets) {
        const score = setScore(kind, s);
        if (score > prev.score && score > (best.get(e.exerciseId) ?? 0)) {
          best.set(e.exerciseId, score);
          out.set(e.exerciseId, s);
        }
      }
    }
  }
  return [...out.entries()].map(([exerciseId, set]) => ({ exerciseId, set }));
}
