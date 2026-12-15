// Which muscles each exercise works, so the muscle map can show what you trained.
// The main muscles get a whole set; helpers get half a set.
import type { Exercise, Workout } from '@/store/types';

export type Muscle =
  | 'chest' | 'shoulders' | 'biceps' | 'triceps' | 'forearms' | 'abs' | 'obliques'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'traps' | 'lats' | 'lowerBack';

export const MUSCLES: Muscle[] = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'quads', 'hamstrings', 'glutes', 'calves', 'traps', 'lats', 'lowerBack'];

type Work = [main: Muscle[], helpers?: Muscle[]];

const RUN: Work = [['quads', 'calves'], ['hamstrings', 'glutes']];

/** Built-in exercises by id. */
export const EXERCISE_MUSCLES: Record<string, Work> = {
  'ex-bench-press': [['chest'], ['triceps', 'shoulders']],
  'ex-incline-bench-press': [['chest', 'shoulders'], ['triceps']],
  'ex-dumbbell-bench-press': [['chest'], ['triceps', 'shoulders']],
  'ex-incline-dumbbell-press': [['chest', 'shoulders'], ['triceps']],
  'ex-chest-fly': [['chest'], ['shoulders']],
  'ex-cable-crossover': [['chest'], ['shoulders']],
  'ex-chest-press-machine': [['chest'], ['triceps', 'shoulders']],
  'ex-push-up': [['chest'], ['triceps', 'shoulders', 'abs']],
  'ex-incline-push-up': [['chest'], ['triceps', 'shoulders']],
  'ex-dips': [['chest', 'triceps'], ['shoulders']],
  'ex-deadlift': [['hamstrings', 'glutes', 'lowerBack'], ['quads', 'traps', 'forearms', 'lats']],
  'ex-barbell-row': [['lats'], ['traps', 'biceps', 'lowerBack', 'shoulders']],
  'ex-dumbbell-row': [['lats'], ['traps', 'biceps', 'shoulders']],
  'ex-pull-up': [['lats'], ['biceps', 'traps', 'forearms']],
  'ex-chin-up': [['lats', 'biceps'], ['traps', 'forearms']],
  'ex-lat-pulldown': [['lats'], ['biceps', 'traps']],
  'ex-seated-cable-row': [['lats'], ['traps', 'biceps']],
  'ex-t-bar-row': [['lats'], ['traps', 'biceps', 'lowerBack']],
  'ex-back-extension': [['lowerBack'], ['glutes', 'hamstrings']],
  'ex-inverted-row': [['lats'], ['traps', 'biceps']],
  'ex-resistance-band-row': [['lats'], ['traps', 'biceps']],
  'ex-overhead-press': [['shoulders'], ['triceps', 'traps']],
  'ex-dumbbell-shoulder-press': [['shoulders'], ['triceps']],
  'ex-arnold-press': [['shoulders'], ['triceps']],
  'ex-lateral-raise': [['shoulders'], ['traps']],
  'ex-front-raise': [['shoulders']],
  'ex-rear-delt-fly': [['shoulders'], ['traps']],
  'ex-face-pull': [['shoulders', 'traps']],
  'ex-shrug': [['traps'], ['forearms']],
  'ex-pike-push-up': [['shoulders'], ['triceps']],
  'ex-squat': [['quads', 'glutes'], ['hamstrings', 'lowerBack']],
  'ex-front-squat': [['quads'], ['glutes', 'abs']],
  'ex-goblet-squat': [['quads', 'glutes'], ['abs']],
  'ex-bodyweight-squat': [['quads', 'glutes']],
  'ex-leg-press': [['quads', 'glutes'], ['hamstrings']],
  'ex-romanian-deadlift': [['hamstrings', 'glutes'], ['lowerBack']],
  'ex-lunge': [['quads', 'glutes'], ['hamstrings']],
  'ex-walking-lunge': [['quads', 'glutes'], ['hamstrings']],
  'ex-bulgarian-split-squat': [['quads', 'glutes'], ['hamstrings']],
  'ex-step-up': [['quads', 'glutes']],
  'ex-leg-curl': [['hamstrings']],
  'ex-leg-extension': [['quads']],
  'ex-hip-thrust': [['glutes'], ['hamstrings']],
  'ex-glute-bridge': [['glutes'], ['hamstrings']],
  'ex-calf-raise': [['calves']],
  'ex-wall-sit': [['quads']],
  'ex-bicep-curl': [['biceps'], ['forearms']],
  'ex-barbell-curl': [['biceps'], ['forearms']],
  'ex-hammer-curl': [['biceps', 'forearms']],
  'ex-preacher-curl': [['biceps']],
  'ex-tricep-pushdown': [['triceps']],
  'ex-skull-crusher': [['triceps']],
  'ex-overhead-tricep-extension': [['triceps']],
  'ex-close-grip-bench-press': [['triceps', 'chest'], ['shoulders']],
  'ex-bench-dip': [['triceps'], ['shoulders']],
  'ex-diamond-push-up': [['triceps', 'chest']],
  'ex-plank': [['abs'], ['obliques']],
  'ex-side-plank': [['obliques'], ['abs']],
  'ex-crunch': [['abs']],
  'ex-sit-up': [['abs']],
  'ex-hanging-leg-raise': [['abs'], ['forearms']],
  'ex-lying-leg-raise': [['abs']],
  'ex-russian-twist': [['obliques'], ['abs']],
  'ex-mountain-climber': [['abs'], ['shoulders']],
  'ex-bicycle-crunch': [['abs', 'obliques']],
  'ex-cable-crunch': [['abs']],
  'ex-ab-wheel-rollout': [['abs'], ['lats']],
  'ex-burpee': [['quads', 'chest'], ['shoulders', 'abs']],
  'ex-kettlebell-swing': [['glutes', 'hamstrings'], ['lowerBack', 'shoulders']],
  'ex-clean-and-press': [['shoulders', 'quads', 'glutes'], ['traps', 'triceps']],
  'ex-thruster': [['quads', 'shoulders'], ['glutes', 'triceps']],
  'ex-jumping-jacks': [['calves'], ['shoulders']],
  'ex-running': RUN,
  'ex-treadmill': RUN,
  'ex-walking': [['calves'], ['quads']],
  'ex-cycling': [['quads'], ['calves', 'glutes']],
  'ex-stationary-bike': [['quads'], ['calves']],
  'ex-rowing-machine': [['lats', 'quads'], ['biceps', 'hamstrings']],
  'ex-elliptical': [['quads'], ['glutes']],
  'ex-stair-climber': [['glutes', 'quads'], ['calves']],
  'ex-swimming': [['lats', 'shoulders']],
  'ex-jump-rope': [['calves'], ['shoulders']],
  'ex-farmer-s-walk': [['forearms', 'traps'], ['abs', 'glutes']],
};

/** Your own exercises: a best guess from their muscle group. */
const BY_GROUP: Record<Exercise['group'], Work> = {
  chest: [['chest'], ['triceps', 'shoulders']],
  back: [['lats'], ['traps', 'biceps']],
  shoulders: [['shoulders']],
  legs: [['quads', 'glutes'], ['hamstrings']],
  arms: [['biceps', 'triceps']],
  core: [['abs'], ['obliques']],
  cardio: RUN,
  fullBody: [['quads', 'shoulders'], ['glutes', 'abs']],
  other: [[]],
};

export function musclesOf(ex: Pick<Exercise, 'id' | 'group'>): Work {
  return EXERCISE_MUSCLES[ex.id] ?? BY_GROUP[ex.group] ?? [[]];
}

/** Sets per muscle for workouts between `from` and `to` (ms). Only finished (ticked) sets count. */
export function setsByMuscle(workouts: Workout[], find: (id: string) => Pick<Exercise, 'id' | 'group'>, from: number, to: number) {
  const out = Object.fromEntries(MUSCLES.map(m => [m, 0])) as Record<Muscle, number>;
  for (const w of workouts) {
    const at = w.end ?? w.start;
    if (at < from || at >= to) continue;
    for (const e of w.entries) {
      const sets = e.sets.filter(s => s.done).length;
      if (!sets) continue;
      const [main, helpers = []] = musclesOf(find(e.exerciseId));
      for (const m of main) out[m] += sets;
      for (const m of helpers) out[m] += sets / 2;
    }
  }
  for (const m of MUSCLES) out[m] = Math.round(out[m] * 2) / 2;
  return out;
}

/** 0 = not trained, 1 = a little, 2 = good, 3 = lots. `days` is how long the time window is. */
export function muscleLevel(sets: number, days: number) {
  const perWeek = (sets * 7) / days;
  if (sets <= 0) return 0;
  if (perWeek < 6) return 1;
  if (perWeek < 12) return 2;
  return 3;
}

/** The level edges for a time window, as whole sets (for the legend). */
export function levelEdges(days: number) {
  const k = days / 7;
  return [Math.round(6 * k), Math.round(12 * k)] as const;
}

/** Muscles you haven't trained in the time window, but only if you trained something. */
export function missedMuscles(sets: Record<Muscle, number>) {
  const any = MUSCLES.some(m => sets[m] > 0);
  return any ? MUSCLES.filter(m => sets[m] === 0) : [];
}
