// Checks the food-goal maths (src/plan/planMath.ts) for every kind of person, on every build.
// If any of these fail, GitHub won't build the app. Run them on the laptop with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { planGoalUpdate } from '@/plan/planGoal';
import { buildMealPlan } from '@/plan/mealPlan';
import { dailyBurn, foodFloor, goalDateWithSteps, healthyMinKg, KCAL_PER_KG, makePlan, minimumKcal, STEP_GOAL } from '@/plan/planMath';
import type { Goal, Pace, Profile, Settings, Sex, TrainDays } from '@/store/types';

const NOW = Date.UTC(2026, 11, 12);
const person = (p: Partial<Profile>): Profile => ({
  goal: 'lose', age: 35, heightCm: 175, weightKg: 85, goalKg: 75, sex: 'male', days: 'mid', place: 'gym',
  minutes: 45, eating: 'right', pace: 'steady', createdAt: NOW, ...p,
});

// Every combination of these (about 30,000 people).
const SEXES: Sex[] = ['male', 'female', 'unsaid'];
const AGES = [18, 25, 35, 50, 65, 80];
const HEIGHTS = [150, 165, 180, 195];
const WEIGHTS = [45, 60, 75, 95, 120, 160];
const DAYS: TrainDays[] = ['low', 'mid', 'high'];
const PACES: Pace[] = ['easy', 'steady', 'faster'];
const GOALS: Goal[] = ['lose', 'keep', 'fit', 'muscle'];
const MINUTES = [20, 45, 60];
function* everyone() {
  for (const sex of SEXES) for (const age of AGES) for (const heightCm of HEIGHTS) for (const weightKg of WEIGHTS)
    for (const days of DAYS) for (const pace of PACES) for (const goal of GOALS) for (const minutes of MINUTES) {
      const goalKg = goal === 'lose' ? Math.round(weightKg * 0.85) : goal === 'muscle' ? weightKg + 5 : undefined;
      yield person({ sex, age, heightCm, weightKg, days, pace, goal, goalKg, minutes });
    }
}

test('Kyle: 113 kg to 90 kg with 5 workouts is NOT 2,760 kcal any more (the 1.5.0 bug)', () => {
  const kyle = person({ age: 36, heightCm: 180, weightKg: 113, goalKg: 90, days: 'high', pace: 'faster' });
  const plan = makePlan(kyle);
  assert.ok(plan.kcal >= 2000 && plan.kcal <= 2300, `got ${plan.kcal}`);
  assert.equal(plan.perWeek, -0.75);
});

test('worked examples (hand-checked numbers; if the maths changes on purpose, update these)', () => {
  // 113 kg man: resting 2,080 x 1.2 = 2,496 + 6,000 steps 271 + 5 x 45 min 212 = 2,979 - 825 = 2,150
  assert.equal(makePlan(person({ age: 36, heightCm: 180, weightKg: 113, goalKg: 90, days: 'high', pace: 'faster' })).kcal, 2150);
  // 70 kg woman, 3 workouts, steady: burns 1,951; a 550 cut is more than 25% (488), so 1,463 -> 1,460
  assert.equal(makePlan(person({ sex: 'female', age: 30, heightCm: 165, weightKg: 70, goalKg: 62, days: 'mid' })).kcal, 1460);
  // 80 kg man keeping his weight, 3 workouts: 2,120 + 192 + 90 = 2,400
  assert.equal(makePlan(person({ goal: 'keep', goalKg: undefined, age: 30, heightCm: 178, weightKg: 80 })).kcal, 2400);
  // 70 kg man building muscle, steady: what he burns + 275 kcal (0.25 kg a week)
  const m = person({ goal: 'muscle', goalKg: 75, age: 25, heightCm: 180, weightKg: 70 });
  assert.equal(makePlan(m).kcal, Math.round((dailyBurn(m).total + (0.25 * KCAL_PER_KG) / 7) / 10) * 10);
});

test('everyday needs stay within published guidelines (US Dietary Guidelines 2020-2025)', () => {
  // Reference man (40, 177 cm, 70 kg) and woman (40, 163 cm, 58 kg), keeping their weight.
  // Guidelines: sedentary man 2,200-2,400, active 2,800-3,000; sedentary woman 1,800, active 2,200.
  // MultiStride is careful on purpose (people log a bit less than they eat), so it may be up to 20%
  // under the sedentary number, but never above the active one.
  for (const days of DAYS) {
    const man = makePlan(person({ goal: 'keep', goalKg: undefined, age: 40, heightCm: 177, weightKg: 70, days })).kcal;
    const woman = makePlan(person({ goal: 'keep', goalKg: undefined, sex: 'female', age: 40, heightCm: 163, weightKg: 58, days })).kcal;
    assert.ok(man >= 2200 * 0.8 && man <= 3000, `man ${days}: ${man}`);
    assert.ok(woman >= 1800 * 0.8 && woman <= 2200, `woman ${days}: ${woman}`);
  }
});

test('safety rules hold for every kind of person', () => {
  let n = 0;
  for (const p of everyone()) {
    n++;
    const plan = makePlan(p);
    const burn = dailyBurn(p);
    const where = JSON.stringify({ ...p, createdAt: undefined });
    assert.ok(Number.isFinite(plan.kcal) && plan.kcal % 10 === 0, `odd number ${plan.kcal} ${where}`);
    assert.ok(plan.kcal >= foodFloor(p) && plan.kcal <= 6000, `${plan.kcal} out of range ${where}`);
    const keep = makePlan({ ...p, goal: 'keep', goalKg: undefined }).kcal;
    if (p.goal === 'lose') {
      if (p.age < 18) continue;
      // At (or under) the lowest healthy weight: no cut at all.
      if (p.weightKg <= healthyMinKg(p.heightCm) + 0.5) {
        assert.equal(plan.kcal, keep, `cut for someone at a low weight ${where}`);
        assert.equal(plan.goalDate, undefined);
        continue;
      }
      const floor = minimumKcal(p, burn.resting);
      // Never below the minimum or the resting energy.
      assert.ok(plan.kcal >= Math.min(floor, Math.round(burn.total / 10) * 10) - 10, `below the minimum ${where}`);
      // A real cut (at least 200 kcal), unless the minimum stops it.
      assert.ok(plan.kcal <= burn.total - 200 || plan.kcal <= floor + 10, `no real cut: ${plan.kcal} vs burn ${burn.total} ${where}`);
      // Never more than 30% of what the body burns.
      assert.ok(plan.kcal >= burn.total * 0.7 - 10, `cut too big ${where}`);
      // Never losing more than 1% of body weight a week.
      assert.ok(-plan.perWeek <= p.weightKg * 0.01 + 0.01, `losing too fast ${plan.perWeek} ${where}`);
      // Less food than keeping the weight.
      assert.ok(plan.kcal <= keep, `lose ${plan.kcal} > keep ${keep} ${where}`);
      // The goal date matches the pace (perWeek is shown rounded to 0.01 kg), and never aims under
      // the lowest healthy weight.
      if (plan.goalDate && p.goalKg !== undefined && plan.perWeek < 0) {
        const kg = p.weightKg - Math.max(p.goalKg, healthyMinKg(p.heightCm));
        const weeks = (plan.goalDate - NOW) / (7 * 86_400_000);
        const pw = -plan.perWeek;
        assert.ok(weeks >= kg / (pw + 0.005) - 0.5 && weeks <= kg / Math.max(0.001, pw - 0.005) + 0.5, `goal date off ${where}`);
      }
    } else if (p.goal === 'muscle') {
      // More than keeping the weight (unless both are at the minimum for very small people).
      assert.ok(plan.kcal > keep || plan.kcal === foodFloor(p), `muscle ${plan.kcal} <= keep ${keep} ${where}`);
      assert.ok(plan.kcal <= keep + 450, `muscle surplus too big ${where}`);
    } else {
      assert.equal(plan.kcal, keep, where);
    }
    assert.equal(plan.steps, STEP_GOAL);
  }
  assert.ok(n > 25_000);
});

test('more training or more weight never means less food; a faster pace never means more', () => {
  for (const p of everyone()) {
    if (p.days === 'low') {
      const a = makePlan(p).kcal, b = makePlan({ ...p, days: 'mid' }).kcal, c = makePlan({ ...p, days: 'high' }).kcal;
      assert.ok(a <= b && b <= c, `training ${a} ${b} ${c}`);
    }
    if (p.pace === 'easy' && p.goal === 'lose') {
      const a = makePlan(p).kcal, b = makePlan({ ...p, pace: 'steady' }).kcal, c = makePlan({ ...p, pace: 'faster' }).kcal;
      assert.ok(a >= b && b >= c, `pace ${a} ${b} ${c}`);
    }
  }
});

test('never helps anyone lose weight below a healthy weight (BMI 18.5)', () => {
  // 165 cm: lowest healthy weight is 50.4 kg.
  const thin = person({ sex: 'female', heightCm: 165, weightKg: 50, goalKg: 45 });
  assert.equal(makePlan(thin).kcal, makePlan({ ...thin, goal: 'keep', goalKg: undefined }).kcal);
  assert.equal(makePlan(thin).goalDate, undefined);
  // 60 kg aiming for 45 kg: the plan counts towards 50.4 kg, not 45.
  const p = person({ sex: 'female', heightCm: 165, weightKg: 60, goalKg: 45 });
  const plan = makePlan(p);
  const weeks = (plan.goalDate! - NOW) / (7 * 86_400_000);
  assert.ok(Math.abs(weeks - (60 - healthyMinKg(165)) / -plan.perWeek) < 1);
});

test('under 18: never a food cut', () => {
  const p = person({ age: 16, weightKg: 90, goalKg: 70 });
  assert.equal(makePlan(p).kcal, makePlan({ ...p, goal: 'keep', goalKg: undefined }).kcal);
});

test('the made workout plan counts: fewer workout days, less food', () => {
  const p = person({ days: 'high' });
  assert.ok(makePlan({ ...p, workoutDays: 2 }).kcal < makePlan(p).kcal);
});

test('fewer steps push the goal date later, never earlier', () => {
  const p = person({ weightKg: 100, goalKg: 85 });
  const base = makePlan(p).goalDate!;
  assert.equal(goalDateWithSteps(p, STEP_GOAL), base);
  const d8 = goalDateWithSteps(p, 8000)!, d5 = goalDateWithSteps(p, 5000)!;
  assert.ok(d8 > base && d5 > d8, 'later with fewer steps');
});

test('phones with the old too-high goal get the new one; goals people typed stay', () => {
  const kyle = person({ age: 36, heightCm: 180, weightKg: 113, goalKg: 90, days: 'high', pace: 'faster' });
  const settings = (calorieGoal: number, autoKcal?: number) => ({ calorieGoal, autoKcal }) as Settings;
  const meals = buildMealPlan({ foods: ['chicken', 'rice', 'eggs', 'bread'], meals: [], avoid: [], pattern: 'snacks' }, 2760);
  // 1.5.0 gave 2,760: replaced, meal plan rebuilt.
  const up = planGoalUpdate({ profile: kyle, settings: settings(2760), mealPlan: meals });
  assert.equal(up?.calorieGoal, 2150);
  assert.equal(up?.mealPlan?.kcal, 2150);
  // 1.5.1 gave 2,190: replaced.
  assert.equal(planGoalUpdate({ profile: kyle, settings: settings(2190), mealPlan: null })?.calorieGoal, 2150);
  // Typed their own 2,000: kept.
  assert.equal(planGoalUpdate({ profile: kyle, settings: settings(2000), mealPlan: null }), null);
  // Typed their own after the maths set it: kept.
  assert.equal(planGoalUpdate({ profile: kyle, settings: settings(1900, 2150), mealPlan: null }), null);
  // Already up to date: nothing.
  assert.equal(planGoalUpdate({ profile: kyle, settings: settings(2150, 2150), mealPlan: null }), null);
  // Fewer workout days in the made plan: the goal follows.
  assert.ok(planGoalUpdate({ profile: { ...kyle, workoutDays: 3 }, settings: settings(2150, 2150), mealPlan: null })!.calorieGoal < 2150);
});
