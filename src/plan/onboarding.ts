// The plan maker in one go (the welcome questions): turns the answers about you, your workouts
// and your food into the saved profile, offers the paces with the date each one reaches, and
// decides what answering again keeps. Plain functions, checked by tests/onboarding.test.ts.
import { makePlan } from './planMath';
import type { FoodAvoid, FoodLike, HomeKit, MealAnswers, Pace, Profile, TrainDays, TrainLevel, TrainPlace, TrainWhere, WorkoutAnswers } from '@/store/types';

/** Training days to start with (Monday = 0): spread out, with rest days in between. */
export function defaultWeekdays(days?: TrainDays): number[] {
  if (days === 'low') return [0, 3];
  if (days === 'high') return [0, 1, 3, 4, 5];
  return [0, 2, 4];
}

/** The workout answers while they're being picked (some may still be empty). */
export type WorkoutDraft = { where: TrainWhere[]; kit: HomeKit[]; weekdays: number[]; minutes?: number; level?: TrainLevel };

/** Where to start the workout questions: the answers a made plan used, or a guess from the profile. */
export function workoutDraftFrom(profile: Profile | null | undefined, made?: WorkoutAnswers): WorkoutDraft {
  if (made) return { where: [...made.where], kit: [...made.kit], weekdays: [...made.weekdays], minutes: made.minutes, level: made.level };
  const place = profile?.place;
  return {
    where: place === 'gym' ? ['gym'] : place === 'outside' ? ['outside'] : place ? ['home'] : [],
    kit: place === 'homeWeights' ? ['dumbbells'] : place === 'homeNone' ? ['none'] : [],
    weekdays: defaultWeekdays(profile?.days),
    minutes: profile?.minutes && [20, 30, 45, 60].includes(profile.minutes) ? profile.minutes : 45,
  };
}

/** The finished workout answers (home gear only counts when training at home). */
export const workoutAnswersOf = (d: WorkoutDraft): WorkoutAnswers => ({
  where: d.where,
  kit: d.where.includes('home') ? d.kit : [],
  weekdays: d.weekdays,
  minutes: d.minutes ?? 45,
  level: d.level ?? 'new',
});

/** The older "days a week" answer (0–2, 3–4, 5+), from the days picked. */
export const trainDaysFor = (n: number): TrainDays => (n <= 2 ? 'low' : n <= 4 ? 'mid' : 'high');

/** Home gear that counts as "weights". */
const WEIGHTS: HomeKit[] = ['dumbbells', 'kettlebell', 'bands', 'bench', 'pullup'];

/** The profile's single "where" answer, from the places and home gear picked. */
export function placeFor(where: TrainWhere[], kit: HomeKit[]): TrainPlace {
  if (where.includes('gym')) return 'gym';
  if (where.includes('home')) return kit.some(k => WEIGHTS.includes(k)) ? 'homeWeights' : 'homeNone';
  return 'outside';
}

/** The profile answers the workout questions fill in: the food maths counts these workouts. */
export function trainingPart(w: WorkoutAnswers): Pick<Profile, 'days' | 'workoutDays' | 'minutes' | 'place'> {
  return { days: trainDaysFor(w.weekdays.length), workoutDays: w.weekdays.length, minutes: w.minutes, place: placeFor(w.where, w.kit) };
}

function sameSet<T>(a: readonly T[], b: readonly T[]) {
  return a.length === b.length && a.every(x => b.includes(x));
}

/** True when both answers make the same workout plan, so a plan someone changed by hand can stay. */
export function sameWorkoutAnswers(a: WorkoutAnswers, b: WorkoutAnswers): boolean {
  return sameSet(a.where, b.where) && sameSet(a.kit, b.kit) && sameSet(a.weekdays, b.weekdays) && a.minutes === b.minutes && a.level === b.level;
}

/** True when both answers make the same meal plan, so meals someone changed by hand can stay. */
export function sameMealAnswers(a: MealAnswers, b: MealAnswers): boolean {
  return sameSet(a.foods, b.foods) && sameSet(a.meals, b.meals) && sameSet(a.avoid, b.avoid) && a.pattern === b.pattern;
}

/** Foods that a "don't eat" answer rules out, so their photos aren't offered. */
const CLASH: Partial<Record<FoodLike, FoodAvoid[]>> = {
  chicken: ['vegetarian'],
  beef: ['vegetarian'],
  fish: ['vegetarian', 'noFish'],
  dairy: ['noDairy'],
  cheese: ['noDairy'],
};
export const foodAllowed = (food: FoodLike, avoid: FoodAvoid[]) => !(CLASH[food] ?? []).some(x => avoid.includes(x));

/** New "don't eat" answers, also unticking liked foods they rule out (e.g. chicken for vegetarians). */
export const withAvoid = (m: MealAnswers, avoid: FoodAvoid[]): MealAnswers => ({ ...m, avoid, foods: m.foods.filter(f => foodAllowed(f, avoid)) });

export interface PaceOption {
  pace: Pace;
  /** Food a day with this pace (kcal). */
  kcal: number;
  /** kg a week (negative = losing). */
  perWeek: number;
  /** When the goal weight is reached at this pace, if there's a weight goal. */
  goalDate?: number;
}

/**
 * The paces worth offering, each with its food goal, weekly change and goal date. When the safety
 * limits make two paces the same plan, only the slower one is shown. An empty list means the pace
 * changes nothing for this person (no weight to lose or gain, under 18, already eats too little…).
 */
export function paceOptions(p: Profile): PaceOption[] {
  const out: PaceOption[] = [];
  for (const pace of ['easy', 'steady', 'faster'] as Pace[]) {
    const plan = makePlan({ ...p, pace });
    if (out.length && out[out.length - 1].kcal === plan.kcal) continue;
    out.push({ pace, kcal: plan.kcal, perWeek: plan.perWeek, goalDate: plan.goalDate });
  }
  return out.length > 1 ? out : [];
}
