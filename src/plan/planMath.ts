// Works out a personal plan from the welcome answers: how much to eat, how much to train,
// and roughly when the goal weight could be reached. It's all maths on the phone (no paid
// service). How much someone burns in a day is added up from clear parts (see dailyBurn):
//  1. Resting: Mifflin–St Jeor, the formula dietitians use most.
//  2. Everyday life: x1.2, the standard "sitting job" number. It also covers digesting food
//     and the ~4,000 steps most people take anyway.
//  3. Steps: the plan counts on 10,000 a day, so the extra 6,000 are added (walking burns about
//     0.5 kcal per kg per km on top of resting; ~1,300 steps make a km).
//  4. Workouts: a mixed strength + cardio session is about 4.5 METs, so 3.5 METs on top of resting.
// This deliberately leaves out guesses like "very active" (x1.725), which made plans far too
// high. People also tend to log a bit less food than they really eat, so careful is better.
// About 7,700 kcal of food is one kg of body weight.
// Safety rules (checked by tests/plan.test.ts on every build): never below a minimum amount of
// food or the resting energy, never cut more than 25% of what the body burns (30% with a BMI of
// 30+), never lose more than 1% of body weight a week, and never cut food for under-18s.
import type { Pace, Profile, TrainDays } from '@/store/types';

export const KCAL_PER_KG = 7700;
/** The step goal every plan starts with. People can lower it, but they're told it slows them down. */
export const STEP_GOAL = 10_000;
/** Steps most people take anyway on a normal day; the everyday-life part already counts them. */
export const EVERYDAY_STEPS = 4000;
/** Energy walking burns on top of resting, per step and per kg of body weight. */
export const KCAL_PER_STEP_PER_KG = 0.0004;
/** Everyday life with a sitting job, as a multiple of resting energy. */
export const EVERYDAY_LIFE = 1.2;
/** A workout burns this many METs on top of resting (1 MET = 1 kcal per kg per hour). */
export const WORKOUT_METS = 3.5;

/** Energy used at rest (kcal a day). "Rather not say" uses the middle of the two formulas. */
export function restingKcal(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'sex'>) {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return base + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78);
}

export const WORKOUTS_A_WEEK: Record<TrainDays, number> = { low: 2, mid: 3, high: 5 };
/** How many workouts a week the plan counts on: the made workout plan's days, or the welcome answer. */
export const workoutsAWeek = (p: Profile) => p.workoutDays ?? WORKOUTS_A_WEEK[p.days];

/** What the body burns in a day (kcal), in parts, when following the plan (10,000 steps + the workouts). */
export function dailyBurn(p: Profile, steps = STEP_GOAL) {
  const resting = restingKcal(p);
  const everyday = resting * EVERYDAY_LIFE;
  const walking = Math.max(0, steps - EVERYDAY_STEPS) * KCAL_PER_STEP_PER_KG * p.weightKg;
  const workouts = (workoutsAWeek(p) * (p.minutes / 60) * WORKOUT_METS * p.weightKg) / 7;
  return { resting, everyday, walking, workouts, total: everyday + walking + workouts };
}

/** Weekly change in kg for each pace (losing weight, or gaining for muscle). */
const LOSE_PER_WEEK: Record<Pace, number> = { easy: 0.25, steady: 0.5, faster: 0.75 };
const GAIN_PER_WEEK: Record<Pace, number> = { easy: 0.1, steady: 0.25, faster: 0.35 };

/** The lowest healthy weight for a height (BMI 18.5). Plans never help anyone lose weight below it. */
export const healthyMinKg = (heightCm: number) => 18.5 * (heightCm / 100) ** 2;

/** The least food any plan suggests (kcal a day), whatever the goal. */
export const foodFloor = (p: Pick<Profile, 'sex'>) => (p.sex === 'male' ? 1500 : p.sex === 'female' ? 1200 : 1350);

/** The least food a weight-loss plan suggests: the floor, and never below resting energy. */
export function minimumKcal(p: Pick<Profile, 'sex'>, resting: number) {
  return Math.max(foodFloor(p), Math.round(resting));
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
  const { resting, total: needs } = dailyBurn(p);
  const young = p.age < 18;
  let kcal = needs;
  let perWeek = 0;
  let softened = false;

  // Already at (or under) the lowest healthy weight: no cutting, just healthy habits.
  const lowest = healthyMinKg(p.heightCm);
  const wantsLess = (p.goal === 'lose' || (p.goalKg !== undefined && p.goalKg < p.weightKg && p.goal !== 'muscle')) && p.weightKg > lowest + 0.5;
  // Count towards the goal, but never below the lowest healthy weight.
  const goalKg = p.goalKg !== undefined && p.goalKg < p.weightKg ? Math.max(p.goalKg, lowest) : p.goalKg;
  const wantsMore = p.goal === 'muscle';

  if (wantsLess && !young) {
    // People who already eat less than they need start at the easy pace.
    const pace: Pace = p.eating === 'less' ? 'easy' : p.pace;
    let cut = (LOSE_PER_WEEK[pace] * KCAL_PER_KG) / 7;
    // Never cut more than 25% of what the body needs (30% for a BMI of 30 or more, where a bigger
    // cut is still safe and normal).
    const bmi = p.weightKg / (p.heightCm / 100) ** 2;
    const maxCut = Math.min(needs * (bmi >= 30 ? 0.3 : 0.25), (p.weightKg * 0.01 * KCAL_PER_KG) / 7);
    if (cut > maxCut) { cut = maxCut; softened = true; }
    kcal = needs - cut;
    const min = minimumKcal(p, resting);
    if (kcal < min) { kcal = Math.min(needs, min); softened = true; }
    kcal = Math.round(kcal / 10) * 10; // the number people see, so the goal date fits it exactly
    perWeek = Math.min(0, -((needs - kcal) * 7) / KCAL_PER_KG);
    if (pace !== p.pace) softened = true;
  } else if (wantsMore) {
    const gain = GAIN_PER_WEEK[p.pace];
    kcal = needs + (gain * KCAL_PER_KG) / 7;
    perWeek = gain;
  } else if (wantsLess && young) {
    softened = true; // still growing: no cutting food, just healthy habits
  } else if (p.goal === 'lose') {
    softened = true; // already at the lowest healthy weight: no cutting
  }

  // Whatever the goal, never less than the floor (small or older people can come out very low).
  if (kcal < foodFloor(p)) kcal = foodFloor(p);

  // Protein: about 1.6 g per kg (of the goal weight when losing), rounded to 5 g.
  const proteinBase = wantsLess && p.goalKg ? Math.max(p.goalKg, p.weightKg * 0.85) : p.weightKg;
  const proteinG = Math.round((proteinBase * 1.6) / 5) * 5;

  let goalDate: number | undefined;
  if (goalKg !== undefined && perWeek !== 0) {
    const diff = goalKg - p.weightKg;
    if (Math.sign(diff) === Math.sign(perWeek) && Math.abs(diff) >= 0.5) {
      const weeks = Math.abs(diff / perWeek);
      goalDate = from + Math.round(weeks * 7) * 86_400_000;
    }
  }

  return {
    kcal: Math.round(kcal / 10) * 10,
    proteinG,
    steps: STEP_GOAL, // everyone aims for 10,000 a day
    workoutsPerWeek: workoutsAWeek(p),
    minutes: p.minutes,
    perWeek: Math.round(perWeek * 100) / 100,
    goalDate,
    softened,
  };
}

/**
 * When the goal weight could be reached with a lower step goal (the plan counts on 10,000 a day).
 * Fewer steps burn less (see dailyBurn). Returns undefined when it can't be
 * worked out (no weight-loss goal), or Infinity when the fewer steps cancel out the weight loss.
 */
export function goalDateWithSteps(p: Profile, steps: number): number | undefined {
  const plan = makePlan(p);
  if (!plan.goalDate || plan.perWeek >= 0 || p.goalKg === undefined) return undefined;
  if (steps >= STEP_GOAL) return plan.goalDate;
  const lessKcalADay = dailyBurn(p).walking - dailyBurn(p, steps).walking;
  const perWeek = plan.perWeek + (lessKcalADay * 7) / KCAL_PER_KG;
  if (perWeek >= -0.01) return Infinity;
  const weeks = Math.abs((p.goalKg - p.weightKg) / perWeek);
  return p.createdAt + Math.round(weeks * 7) * 86_400_000;
}

/**
 * The lowest and highest food goal the plan can move to after a check-in (kcal a day).
 * Losing: between the safe minimum and what the body burns (never eat more than you burn).
 * Keeping or gaining: between the floor and a little above what the body burns.
 */
export function kcalBounds(p: Profile): { min: number; max: number } {
  const { resting, total } = dailyBurn(p);
  const plan = makePlan(p);
  const r10 = (n: number) => Math.round(n / 10) * 10;
  if (plan.perWeek < 0) return { min: minimumKcal(p, resting), max: Math.max(plan.kcal, r10(total)) };
  return { min: foodFloor(p), max: Math.max(plan.kcal, r10(total + (plan.perWeek > 0 ? 800 : 500))) };
}
