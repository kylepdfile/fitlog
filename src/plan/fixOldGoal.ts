// FitLog 1.5.0 and older used textbook activity numbers that made the daily food goal far too
// high (for example 2,760 kcal for someone trying to lose 23 kg). This runs once after the
// update: if someone's food goal is still the number the old maths gave (so they didn't type
// their own), it's replaced with the new, careful number. A meal plan made for the old number
// is rebuilt for the new one.
import { buildMealPlan } from './mealPlan';
import { makePlan, restingKcal } from './planMath';
import type { AppData, Profile } from '@/store/types';

const OLD_ACTIVITY = { low: 1.375, mid: 1.55, high: 1.725 } as const;
const OLD_LOSE = { easy: 0.25, steady: 0.5, faster: 0.75 } as const;
const OLD_GAIN = { easy: 0.1, steady: 0.25, faster: 0.35 } as const;

/** The food goal the old maths gave for these answers. */
export function oldPlanKcal(p: Profile): number {
  const resting = restingKcal(p);
  const needs = resting * OLD_ACTIVITY[p.days];
  let kcal = needs;
  const wantsLess = p.goal === 'lose' || (p.goalKg !== undefined && p.goalKg < p.weightKg && p.goal !== 'muscle');
  if (wantsLess && p.age >= 18) {
    const pace = p.eating === 'less' ? 'easy' : p.pace;
    const cut = Math.min((OLD_LOSE[pace] * 7700) / 7, needs * 0.25);
    kcal = needs - cut;
    const floor = p.sex === 'male' ? 1500 : p.sex === 'female' ? 1200 : 1350;
    const min = Math.max(floor, Math.round(resting));
    if (kcal < min) kcal = Math.min(needs, min);
  } else if (p.goal === 'muscle') {
    kcal = needs + (OLD_GAIN[p.pace] * 7700) / 7;
  }
  return Math.round(kcal / 10) * 10;
}

/** What to change (or nothing), given the saved data. */
export function fixOldGoal(d: Pick<AppData, 'profile' | 'settings' | 'mealPlan'>) {
  const p = d.profile;
  if (!p) return null;
  const old = oldPlanKcal(p);
  const next = makePlan(p).kcal;
  if (old === next) return null;
  const goalIsOld = Math.abs(d.settings.calorieGoal - old) < 1;
  const mealIsOld = !!d.mealPlan && Math.abs(d.mealPlan.kcal - old) < 1;
  if (!goalIsOld && !mealIsOld) return null;
  return {
    calorieGoal: goalIsOld ? next : undefined,
    mealPlan: mealIsOld && d.mealPlan ? buildMealPlan(d.mealPlan.answers, next) : undefined,
  };
}
