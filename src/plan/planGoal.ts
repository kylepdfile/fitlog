// Keeps the daily food goal in step with the plan maths. While someone's goal is still the
// number the maths gave them (they didn't type their own), it follows the maths: after an app
// update that improves the maths, and after they make a workout plan with a different number of
// days. A goal they typed themselves is never changed. A meal plan made for the old goal is
// rebuilt for the new one (same answers).
import { aimProtein } from './coach';
import { rebuildMealPlan } from './mealPlan';
import { kcalBounds, makePlan, restingKcal } from './planMath';
import type { AppData, MealPlan, Profile } from '@/store/types';

/** Food goals older versions of FitLog gave (1.5.0 and older, and 1.5.1), so they're recognised. */
export function oldPlanKcals(p: Profile): number[] {
  const resting = restingKcal(p);
  const lose = { easy: 0.25, steady: 0.5, faster: 0.75 }[p.eating === 'less' ? 'easy' : p.pace];
  const gain = { easy: 0.1, steady: 0.25, faster: 0.35 }[p.pace];
  const bmi = p.weightKg / (p.heightCm / 100) ** 2;
  const wantsLess = p.goal === 'lose' || (p.goalKg !== undefined && p.goalKg < p.weightKg && p.goal !== 'muscle');
  const floor = Math.max(p.sex === 'male' ? 1500 : p.sex === 'female' ? 1200 : 1350, Math.round(resting));
  const versions = [
    { act: { low: 1.375, mid: 1.55, high: 1.725 }, maxCut: 0.25 }, // 1.5.0 and older
    { act: { low: 1.3, mid: 1.375, high: 1.45 }, maxCut: bmi >= 30 ? 0.3 : 0.25 }, // 1.5.1
  ];
  return versions.map(({ act, maxCut }) => {
    const needs = resting * act[p.days];
    let kcal = needs;
    if (wantsLess && p.age >= 18) {
      kcal = needs - Math.min((lose * 7700) / 7, needs * maxCut);
      if (kcal < floor) kcal = Math.min(needs, floor);
    } else if (p.goal === 'muscle') kcal = needs + (gain * 7700) / 7;
    return Math.round(kcal / 10) * 10;
  });
}

/** What to change so the goal follows the maths, or null when nothing should change. */
export function planGoalUpdate(d: Pick<AppData, 'profile' | 'settings' | 'mealPlan'>): { calorieGoal: number; mealPlan?: MealPlan } | null {
  const p = d.profile;
  if (!p) return null;
  const goal = d.settings.calorieGoal;
  // The plan maths, plus what weekly check-ins learned about this body (kept within the safe limits).
  const { min, max } = kcalBounds(p);
  const fresh = Math.round(Math.max(min, Math.min(max, makePlan(p).kcal + (d.settings.kcalAdjust ?? 0))));
  // The number the maths gave last time: saved since 1.5.2, worked out for older versions.
  const auto = d.settings.autoKcal ?? (oldPlanKcals(p).includes(goal) ? goal : undefined);
  if (auto === undefined || goal !== auto) return null; // their own number: leave it
  if (fresh === goal && d.settings.autoKcal === fresh) return null;
  const mealPlan = d.mealPlan && d.mealPlan.kcal !== fresh && d.mealPlan.kcal === goal ? aimProtein(rebuildMealPlan(d.mealPlan, fresh), d.settings.proteinGoal) : undefined;
  return { calorieGoal: fresh, mealPlan };
}
