// Checks the weekly check-in (src/plan/checkIn.ts) on every build: it must only suggest a change
// when the weigh-ins really show one, always in the right direction, in small steps, and never
// below the safe minimum. If any of these fail, GitHub won't build the app. Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dayKey } from '@/lib/util';
import { checkInDue, MAX_CHANGE, weeklyCheckIn } from '@/plan/checkIn';
import { planGoalUpdate } from '@/plan/planGoal';
import { kcalBounds, makePlan } from '@/plan/planMath';
import type { BodyWeightEntry, DayLog, Goal, Pace, Profile, Settings, Sex } from '@/store/types';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 12, 12).getTime(); // midday, so summer-time changes don't matter
const person = (p: Partial<Profile> = {}): Profile => ({
  goal: 'lose', age: 35, heightCm: 180, weightKg: 95, goalKg: 80, sex: 'male', days: 'mid', place: 'gym',
  minutes: 45, eating: 'right', pace: 'steady', createdAt: NOW - 21 * DAY, ...p,
});

/** A small random number maker that gives the same numbers every run. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

/** Weigh-ins over the last 3 weeks, changing `perWeek` kg a week, with day-to-day ups and downs. */
function weighIns(startKg: number, perWeek: number, { every = 1, noise = 0, r = rng(1), days = 21 } = {}): BodyWeightEntry[] {
  const out: BodyWeightEntry[] = [];
  for (let i = days - 1; i >= 0; i -= every) {
    const d = days - 1 - i;
    out.push({ date: dayKey(NOW - i * DAY), kg: Math.round((startKg + (perWeek * d) / 7 + noise * gauss(r)) * 10) / 10 });
  }
  return out;
}
const noFood: Record<string, DayLog> = {};
const check = (profile: Profile, weights: BodyWeightEntry[], kcalNow = makePlan(profile).kcal) =>
  weeklyCheckIn({ profile, weights, days: noFood, kcalNow, now: NOW });

test('the first check-in comes after 2 weeks, then once a week', () => {
  const p = (daysAgo: number) => person({ createdAt: NOW - daysAgo * DAY });
  assert.equal(checkInDue(null, undefined, NOW), false);
  assert.equal(checkInDue(p(13), undefined, NOW), false);
  assert.equal(checkInDue(p(14), undefined, NOW), true);
  assert.equal(checkInDue(p(30), dayKey(NOW - 6 * DAY), NOW), false);
  assert.equal(checkInDue(p(30), dayKey(NOW - 7 * DAY), NOW), true);
  assert.equal(checkInDue(p(30), dayKey(NOW), NOW), false);
  // A check-in from an older plan doesn't count against a new plan.
  assert.equal(checkInDue(p(15), dayKey(NOW - 20 * DAY), NOW), true);
});

test('not enough weigh-ins: asks for more, changes nothing', () => {
  const p = person();
  assert.equal(check(p, []).kind, 'weigh');
  assert.equal(check(p, weighIns(95, -0.5).slice(-2)).kind, 'weigh');
  // 5 weigh-ins, but all in the last week: too short to see a trend.
  const lastWeek = weighIns(95, -0.5).slice(-5);
  const c = check(p, lastWeek);
  assert.equal(c.kind, 'weigh');
  assert.equal(c.change, 0);
  assert.equal(c.kcalNext, c.kcalNow);
});

test('the example from the preview: on track, slower, faster', () => {
  const p = person();
  const plan = makePlan(p);
  assert.equal(plan.perWeek, -0.5);
  // Losing what the plan said (or a little more): no change.
  for (const perWeek of [-0.5, -0.61, -0.4]) {
    const c = check(p, weighIns(95, perWeek));
    assert.equal(c.kind, 'onTrack', `losing ${perWeek} a week`);
    assert.equal(c.change, 0);
    assert.ok(Math.abs(c.perWeek! - perWeek) < 0.05, 'the trend line finds the real speed');
  }
  // Slower (0.25 a week): eat 150 less.
  const slower = check(p, weighIns(95, -0.25));
  assert.equal(slower.kind, 'less');
  assert.equal(slower.change, -150);
  assert.equal(slower.kcalNext, plan.kcal - 150);
  // Not losing at all: the biggest step (200 less), but never below the safe minimum (resting energy).
  const { min } = kcalBounds(p);
  assert.equal(check(p, weighIns(95, 0)).change, Math.max(-200, min - plan.kcal));
  assert.equal(check(p, weighIns(95, 0), plan.kcal + 300).change, -200);
  // Faster (1.2 a week): eat 200 more, and that's too fast for 95 kg.
  const faster = check(p, weighIns(95, -1.2));
  assert.equal(faster.kind, 'more');
  assert.equal(faster.change, 200);
  assert.equal(faster.tooFast, true);
});

test('already eating the least that is safe: suggests moving more instead', () => {
  const p = person({ sex: 'female', age: 60, heightCm: 155, weightKg: 62, goalKg: 55 });
  const { min } = kcalBounds(p);
  const c = check(p, weighIns(62, 0), min);
  assert.equal(c.kind, 'lowest');
  assert.equal(c.change, 0);
  assert.equal(c.kcalNext, min);
  // 100 kcal above the minimum: only goes down to the minimum.
  const near = check(p, weighIns(62, 0), min + 100);
  assert.equal(near.kind, 'less');
  assert.equal(near.kcalNext, min);
});

test('building muscle: the direction is the other way round', () => {
  const p = person({ goal: 'muscle', weightKg: 70, goalKg: 75 });
  assert.equal(makePlan(p).perWeek, 0.25);
  assert.equal(check(p, weighIns(70, 0.25)).kind, 'onTrack');
  const tooMuch = check(p, weighIns(70, 0.7));
  assert.equal(tooMuch.kind, 'less', 'gaining too fast (fat): eat a bit less');
  const notGaining = check(p, weighIns(70, -0.1));
  assert.equal(notGaining.kind, 'more', 'not gaining: eat a bit more');
});

test('keeping weight: a slow drift up or down is corrected', () => {
  const p = person({ goal: 'keep', goalKg: undefined });
  assert.equal(check(p, weighIns(95, 0)).kind, 'onTrack');
  assert.equal(check(p, weighIns(95, 0.5)).kind, 'less');
  assert.equal(check(p, weighIns(95, -0.5)).kind, 'more');
});

test('every kind of person and speed: small steps, right direction, never past the limits', () => {
  const r = rng(7);
  const SEXES: Sex[] = ['male', 'female', 'unsaid'];
  const GOALS: Goal[] = ['lose', 'keep', 'fit', 'muscle'];
  const PACES: Pace[] = ['easy', 'steady', 'faster'];
  for (let i = 0; i < 4000; i++) {
    const pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)];
    const weightKg = 45 + Math.round(r() * 115);
    const goal = pick(GOALS);
    const p = person({
      sex: pick(SEXES), age: 18 + Math.floor(r() * 62), heightCm: 150 + Math.round(r() * 45), weightKg, goal,
      goalKg: goal === 'lose' ? Math.round(weightKg * 0.85) : goal === 'muscle' ? weightKg + 5 : undefined, pace: pick(PACES),
    });
    const { min, max } = kcalBounds(p);
    const plan = makePlan(p);
    const kcalNow = Math.round(min + r() * (max - min));
    const perWeek = -1.5 + r() * 2.5;
    const c = check(p, weighIns(weightKg, perWeek, { every: 1 + Math.floor(r() * 4), noise: r() * 0.6, r }), kcalNow);
    const label = `${JSON.stringify(p)} now ${kcalNow} speed ${perWeek.toFixed(2)} → ${c.kind} ${c.change}`;
    assert.ok(Math.abs(c.change) <= MAX_CHANGE, label);
    assert.equal(c.kcalNext, kcalNow + c.change, label);
    assert.ok(c.kcalNext >= Math.min(min, kcalNow), 'never below the safe minimum: ' + label);
    assert.ok(c.kcalNext <= Math.max(max, kcalNow), 'never above the most: ' + label);
    if (c.kind === 'less') assert.ok(c.change < 0 && c.perWeek! > plan.perWeek, label);
    if (c.kind === 'more') assert.ok(c.change > 0 && (c.perWeek! < plan.perWeek || c.tooFast), label);
    if (c.kind === 'onTrack' || c.kind === 'lowest' || c.kind === 'weigh') assert.equal(c.change, 0, label);
    // Losing more than 1% of body weight a week is never "on track" when food can still go up.
    if (c.tooFast && kcalNow + 50 <= max) assert.equal(c.kind, 'more', label);
  }
});

test('normal ups and downs on the scale almost never cause a change', () => {
  // People losing exactly as planned, weighing 2–7 times a week, with ±0.5 kg day-to-day noise.
  const r = rng(42);
  const p = person();
  const plan = makePlan(p);
  let changed = 0;
  const runs = 2000;
  for (let i = 0; i < runs; i++) {
    const every = 1 + Math.floor(r() * 3);
    const c = check(p, weighIns(95, plan.perWeek, { every, noise: 0.5, r }));
    if (c.change !== 0) changed++;
  }
  assert.ok(changed / runs < 0.025, `changed ${changed} of ${runs} times`);
});

test('the food goal keeps what the check-ins learned', () => {
  const p = person();
  const plan = makePlan(p);
  const s = (calorieGoal: number, autoKcal: number, kcalAdjust: number) => ({ calorieGoal, autoKcal, kcalAdjust }) as Settings;
  // After a check-in took 150 off, the maths agrees and changes nothing.
  assert.equal(planGoalUpdate({ profile: p, settings: s(plan.kcal - 150, plan.kcal - 150, -150), mealPlan: null }), null);
  // A new workout plan with more workouts: the new maths, still 150 less.
  const more = { ...p, workoutDays: 5 };
  assert.equal(planGoalUpdate({ profile: more, settings: s(plan.kcal - 150, plan.kcal - 150, -150), mealPlan: null })?.calorieGoal, makePlan(more).kcal - 150);
  // Never below the safe minimum, however many check-ins.
  const { min } = kcalBounds(p);
  assert.equal(planGoalUpdate({ profile: p, settings: s(plan.kcal, plan.kcal, -5000), mealPlan: null })?.calorieGoal, min);
});
