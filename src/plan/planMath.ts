// Works out a personal plan from the welcome answers: how much to eat, how much to train,
// and roughly when the goal weight could be reached. It's all maths on the phone (no paid
// service), using well-known formulas:
//  - Mifflin–St Jeor for the energy the body uses at rest,
//  - a careful activity multiplier (daily life with 10,000 steps, plus the workouts),
//  - about 7,700 kcal per kg of body weight.
// Safety rules: never plan below a minimum amount of food, never cut more than 25% of what the
// body needs, never cut food for people under 18, and only use safe weekly paces.
import type { Pace, Profile, TrainDays } from '@/store/types';

const KCAL_PER_KG = 7700;
/** The step goal every plan starts with. People can lower it, but they're told it slows them down. */
export const STEP_GOAL = 10_000;

/** Energy used at rest (kcal a day). "Rather not say" uses the middle of the two formulas. */
export function restingKcal(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex'>) {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return base + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78);
}

// How much more than resting the body burns in a day: daily life with 10,000 steps, plus the
// workouts. Kept on the careful side on purpose. The textbook numbers (up to 1.725 for 5+
// workouts) are for hard exercise almost every day, and most people burn less than they think.
// Too high a number means a plan that never works, which is worse than one that's a bit strict.
export const ACTIVITY: Record<TrainDays, number> = { low: 1.3, mid: 1.375, high: 1.45 };
export const WORKOUTS_A_WEEK: Record<TrainDays, number> = { low: 2, mid: 3, high: 5 };

/** Weekly change in kg for each pace (losing weight, or gaining for muscle). */
const LOSE_PER_WEEK: Record<Pace, number> = { easy: 0.25, steady: 0.5, faster: 0.75 };
const GAIN_PER_WEEK: Record<Pace, number> = { easy: 0.1, steady: 0.25, faster: 0.35 };

/** The least food a plan will ever suggest (kcal a day). */
function minimumKcal(p: Profile, resting: number) {
  const floor = p.sex === 'male' ? 1500 : p.sex === 'female' ? 1200 : 1350;
  return Math.max(floor, Math.round(resting));
}

export interface PersonalPlan {
  kcal: number; // food a day
  proteinG: number;
  steps: number;
  workoutsPerWeek: number;
  minutes: number;
  /** kg a week (negative = losing). 0 when the goal is to stay the same. */
  perWeek: number;
  /** When the goal weight could be reached (ms), or undefined when there's no weight goal to count towards. */
  goalDate?: number;
  /** True when the plan was made gentler for safety (young age, or the pace was too fast). */
  softened: boolean;
}

export function makePlan(p: Profile, from = p.createdAt): PersonalPlan {
  const resting = restingKcal(p);
  const needs = resting * ACTIVITY[p.days];
  const young = p.age < 18;
  let kcal = needs;
  let perWeek = 0;
  let softened = false;

  const wantsLess = p.goal === 'lose' || (p.goalKg !== undefined && p.goalKg < p.weightKg && p.goal !== 'muscle');
  const wantsMore = p.goal === 'muscle';

  if (wantsLess && !young) {
    // People who already eat less than they need start at the easy pace.
    const pace: Pace = p.eating === 'less' ? 'easy' : p.pace;
    let cut = (LOSE_PER_WEEK[pace] * KCAL_PER_KG) / 7;
    // Never cut more than 25% of what the body needs (30% for a BMI of 30 or more, where a bigger
    // cut is still safe and normal).
    const bmi = p.weightKg / (p.heightCm / 100) ** 2;
    const maxCut = needs * (bmi >= 30 ? 0.3 : 0.25);
    if (cut > maxCut) { cut = maxCut; softened = true; }
    kcal = needs - cut;
    const min = minimumKcal(p, resting);
    if (kcal < min) { kcal = Math.min(needs, min); softened = true; }
    perWeek = -((needs - kcal) * 7) / KCAL_PER_KG;
    if (pace !== p.pace) softened = true;
  } else if (wantsMore) {
    const gain = GAIN_PER_WEEK[p.pace];
    kcal = needs + (gain * KCAL_PER_KG) / 7;
    perWeek = gain;
  } else if (wantsLess && young) {
    softened = true; // still growing: no cutting food, just healthy habits
  }

  // Protein: about 1.6 g per kg (of the goal weight when losing), rounded to 5 g.
  const proteinBase = wantsLess && p.goalKg ? Math.max(p.goalKg, p.weightKg * 0.85) : p.weightKg;
  const proteinG = Math.round((proteinBase * 1.6) / 5) * 5;

  let goalDate: number | undefined;
  if (p.goalKg !== undefined && perWeek !== 0) {
    const diff = p.goalKg - p.weightKg;
    if (Math.sign(diff) === Math.sign(perWeek) && Math.abs(diff) >= 0.5) {
      const weeks = Math.abs(diff / perWeek);
      goalDate = from + Math.round(weeks * 7) * 86_400_000;
    }
  }

  return {
    kcal: Math.round(kcal / 10) * 10,
    proteinG,
    steps: STEP_GOAL, // everyone aims for 10,000 a day
    workoutsPerWeek: WORKOUTS_A_WEEK[p.days],
    minutes: p.minutes,
    perWeek: Math.round(perWeek * 100) / 100,
    goalDate,
    softened,
  };
}

/** Which starter workout plan fits the answers (a key from PLAN_TEMPLATES). */
export function starterPlanKey(p: Profile): string {
  if (p.place === 'homeNone' || p.place === 'outside') return 'home-no-equipment';
  if (p.days === 'high') return 'push-pull-legs';
  if (p.days === 'mid' && p.goal === 'muscle') return 'upper-lower';
  return 'beginner-full-body';
}

/**
 * When the goal weight could be reached with a lower step goal (the plan counts on 10,000 a day).
 * Each step burns roughly 0.0005 kcal per kg of body weight. Returns undefined when it can't be
 * worked out (no weight-loss goal), or Infinity when the fewer steps cancel out the weight loss.
 */
export function goalDateWithSteps(p: Profile, steps: number): number | undefined {
  const plan = makePlan(p);
  if (!plan.goalDate || plan.perWeek >= 0 || p.goalKg === undefined) return undefined;
  if (steps >= STEP_GOAL) return plan.goalDate;
  const lessKcalADay = (STEP_GOAL - steps) * 0.0005 * p.weightKg;
  const perWeek = plan.perWeek + (lessKcalADay * 7) / KCAL_PER_KG;
  if (perWeek >= -0.01) return Infinity;
  const weeks = Math.abs((p.goalKg - p.weightKg) / perWeek);
  return p.createdAt + Math.round(weeks * 7) * 86_400_000;
}
