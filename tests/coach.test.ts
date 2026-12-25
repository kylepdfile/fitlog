// Checks the coach (src/plan/coach.ts) on every build: what it says about a day, that its suggestions
// are foods the person eats in normal amounts that reach the goal, and that adding one never moves a
// meal that was already eaten. Run on the laptop with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { commonById } from '@/food/common';
import { addCoachSnack, aimProtein, coachDay, KCAL_NEAR, lessOf, PROTEIN_NEAR, shrinkMeal, takeSuggestion, trimFood, type Coach } from '@/plan/coach';
import { buildMealPlan, dayTotals, FOOD_LIKES, withTotals } from '@/plan/mealPlan';
import type { FoodAvoid, FoodLike, Meal, MealItem, PlanMeal } from '@/store/types';

const meal = (slot: Meal, kcal: number, protein: number): PlanMeal => ({ idea: 'own', slot, items: [{ food: 'rice', g: 100 }], kcal, protein, carbs: 0, fat: 0 });
const real = (slot: Meal, items: MealItem[], idea = 'own'): PlanMeal => withTotals({ idea, slot, items, kcal: 0, protein: 0, carbs: 0, fat: 0 });
// A day like Kyle's: about 2,150 kcal, but only about 130 of 155 g protein.
const kyle = [
  real('breakfast', [{ food: 'oats', g: 300 }, { food: 'banana', g: 118 }, { food: 'milk', g: 250 }], 'oats'),
  real('lunch', [{ food: 'chicken-breast', g: 165 }, { food: 'rice', g: 225 }, { food: 'veg', g: 150 }], 'chickenRice'),
  real('snack', [{ food: 'peanuts', g: 30 }, { food: 'banana', g: 118 }], 'nutsBanana'),
  real('dinner', [{ food: 'beef-stew', g: 400 }, { food: 'rice', g: 250 }], 'stewRice'),
];
const is = <K extends NonNullable<Coach>['kind']>(c: Coach | null, kind: K) => {
  assert.equal(c?.kind, kind);
  return c as Extract<Coach, { kind: K }>;
};

test('Short on protein: a protein shake first, sized to reach the goal, plus two other kinds of food', () => {
  const day = dayTotals(kyle);
  assert.ok(Math.abs(day.kcal - 2150) <= 30 && Math.abs(day.protein - 130) <= 3, `the test day is ${day.kcal} kcal, ${day.protein} g`);
  const c = is(coachDay(kyle, 2150, 155, undefined, new Set(), false), 'protein');
  assert.equal(c.have, day.protein);
  assert.equal(c.options.length, 3);
  const [shake, ...rest] = c.options;
  assert.equal(shake.item.food, 'shake');
  assert.equal(shake.item.g, 30, 'one scoop is enough');
  assert.equal(shake.idea, 'shakeWater');
  assert.deepEqual([shake.kcal, shake.protein, shake.reaches], [120, 23, true]);
  // Different kinds: not a shake and then two dairy foods.
  assert.deepEqual(new Set(rest.map(o => o.item.food)).size, 2);
  assert.ok(!rest.some(o => o.item.food === 'shake'));
  // Taking the shake: the day reaches the protein goal and stays on its food goal (a bit less rice).
  const next = takeSuggestion(kyle, shake, 2150, new Set(), false);
  const now = dayTotals(next);
  assert.ok(now.protein >= 155 * PROTEIN_NEAR, `protein ${now.protein}`);
  assert.ok(Math.abs(now.kcal - 2150) <= 2150 * 0.02 + 15, `food ${now.kcal}`);
  assert.equal(coachDay(next, 2150, 155, undefined, new Set(), false)?.kind, 'good');
  assert.deepEqual(lessOf(kyle, next).gone, []);
  assert.ok(lessOf(kyle, next).less.includes('White rice'), lessOf(kyle, next).less.join(', '));
  // Meals they made: the same, so one tap is enough. A meal already eaten never changes.
  const own = takeSuggestion(kyle, shake, 2150, new Set([0]), true);
  assert.equal(own.length, 5);
  assert.equal(own[0], kyle[0], 'the eaten breakfast changed');
  assert.equal(coachDay(own, 2150, 155, undefined, new Set([0]), true)?.kind, 'good');
  assert.ok(lessOf(kyle, own).less.includes('White rice'));
  // Already a shake today and still short (a smaller lunch): something different, not a second shake.
  const smallerLunch = own.map((m, i) => (i === 1 ? real('lunch', [{ food: 'chicken-breast', g: 50 }, { food: 'rice', g: 225 }], 'chickenRice') : m));
  const again = is(coachDay(smallerLunch, 2150, 155, undefined, new Set(), true), 'protein');
  assert.ok(again.options.length >= 2 && !again.options.some(o => o.item.food === 'shake'), again.options.map(o => o.item.food).join(', '));
});

// The same day, as numbers only (for checks that don't change any meal).
const kyleNums = [meal('breakfast', 520, 30), meal('lunch', 640, 42), meal('snack', 236, 8), meal('dinner', 750, 50)];

test('Suggestions are only foods they eat, and foods they like come first', () => {
  const veg = is(coachDay(kyleNums, 2150, 155, { foods: [], avoid: ['vegetarian', 'noDairy'] }, new Set(), false), 'protein');
  const vegFoods = veg.options.map(o => o.item.food);
  for (const no of ['shake', 'greek-yoghurt', 'cottage-cheese', 'chicken-breast', 'tuna', 'biltong']) assert.ok(!vegFoods.includes(no), `vegetarian without milk got ${no}`);
  assert.deepEqual(vegFoods, ['egg', 'tofu', 'edamame']);

  const fishFan = is(coachDay(kyleNums, 2150, 155, { foods: ['fish', 'rice'], avoid: [] }, new Set(), false), 'protein');
  assert.deepEqual(fishFan.options.map(o => o.item.food), ['shake', 'tuna', 'egg']);

  // Biltong only where people eat it.
  const beef: { foods: FoodLike[]; avoid: FoodAvoid[] } = { foods: ['beef'], avoid: ['noDairy'] };
  const za = is(coachDay(kyleNums, 2150, 155, { ...beef, region: 'ZA' }, new Set(), false), 'protein');
  const us = is(coachDay(kyleNums, 2150, 155, { ...beef, region: 'US' }, new Set(), false), 'protein');
  assert.ok(za.options.some(o => o.item.food === 'biltong'));
  assert.ok(!us.options.some(o => o.item.food === 'biltong'));
});

test('Food: still to go, over, under and good', () => {
  assert.equal(coachDay([], 2000, 150, undefined, new Set(), true), null);
  const toGo = is(coachDay([meal('breakfast', 500, 30)], 2000, 150, undefined, new Set(), true), 'toGo');
  assert.deepEqual([toGo.kcal, toGo.protein], [1500, 120]);

  const fine = [meal('breakfast', 600, 50), meal('lunch', 700, 50), meal('dinner', 700, 50)];
  assert.equal(coachDay(fine, 2000, 150, undefined, new Set(), true)?.kind, 'good');
  // Within 5% is still good; just over is not.
  assert.equal(coachDay(fine, 2000 * (1 + KCAL_NEAR) - 1, 150, undefined, new Set(), true)?.kind, 'good');

  // Over (with enough protein): a bit less of the foods lowest in protein first (rice), so the protein stays.
  const big = [...kyle, real('snack', [{ food: 'nuts', g: 50 }])];
  for (const own of [true, false]) {
    const o = is(coachDay(big, 2150, 130, undefined, new Set(), own), 'over');
    assert.ok(o.trim, 'a bit less rice is enough');
    assert.equal(o.shrink, null);
    assert.ok(dayTotals(o.trim).kcal <= 2150 * (1 + KCAL_NEAR), `${dayTotals(o.trim).kcal} kcal`);
    assert.ok(dayTotals(o.trim).protein >= dayTotals(big).protein - 8, 'the protein stays');
    assert.equal(o.trim[4], big[4], 'the nuts they added stay');
    assert.ok(lessOf(big, o.trim).less.includes('White rice'));
  }
  // Plans the app made: never a meal changed by hand (all but the nuts here, and half the nuts isn't enough),
  // so the meals are made to fit instead.
  const byHand = big.map((m, i) => (i < 4 ? { ...m, custom: true } : m));
  assert.equal(is(coachDay(byHand, 2150, 130, undefined, new Set(), false), 'over').trim, null);
  // Nothing low in protein to cut (eggs, chicken, vegetables): meals they made, the biggest meal not eaten
  // yet gets smaller (lunch is eaten here); plans the app made: the meals are made to fit again.
  const lean = [
    real('breakfast', [{ food: 'egg', g: 300 }]),
    real('lunch', [{ food: 'chicken-breast', g: 400 }, { food: 'veg', g: 200 }]),
    real('dinner', [{ food: 'chicken-breast', g: 300 }, { food: 'veg', g: 200 }]),
  ];
  const l = is(coachDay(lean, 1600, 150, undefined, new Set([1]), true), 'over');
  assert.deepEqual([l.trim, l.shrink], [null, 2]);
  const la = is(coachDay(lean, 1600, 150, undefined, new Set(), false), 'over');
  assert.deepEqual([la.trim, la.shrink], [null, null]);

  // Under, meals they made: snacks sized to what's missing.
  const under = [meal('breakfast', 500, 50), meal('lunch', 600, 50), meal('dinner', 650, 50)];
  const u = is(coachDay(under, 2000, 150, { foods: ['nuts'], avoid: ['noDairy'] }, new Set(), true), 'under');
  assert.equal(u.kcal, 250);
  assert.ok(u.options.length >= 2 && !u.options.some(x => x.item.food === 'yoghurt'), 'no yoghurt without milk');
  assert.ok(u.options.some(x => x.reaches && 1750 + x.kcal >= 2000 * 0.97));
});

test('Adding a suggestion: before dinner unless dinner is eaten, and eaten meals never move', () => {
  const c = is(coachDay(kyleNums, 2150, 155, undefined, new Set(), false), 'protein');
  const before = addCoachSnack(kyleNums, c.options[0], new Set([0, 1]));
  assert.equal(before.at, 3);
  assert.deepEqual(before.meals.map(m => m.slot), ['breakfast', 'lunch', 'snack', 'snack', 'dinner']);
  assert.equal(before.meals[3].items[0].food, 'shake');
  assert.ok(before.meals[3].custom);
  // Dinner eaten: at the end.
  const after = addCoachSnack(kyleNums, c.options[0], new Set([3]));
  assert.equal(after.at, 4);
  for (const k of [0, 1, 2, 3]) assert.equal(after.meals[k], kyleNums[k]);
  // Now the protein is there.
  assert.ok(dayTotals(after.meals).protein >= 155 * PROTEIN_NEAR);
});

test('Eating a bit less: rice, bread and pasta first, never vegetables, never below half', () => {
  const lunch = real('lunch', [
    { food: 'rice', g: 200 },
    { food: 'chicken-breast', g: 150 },
    { food: 'veg', g: 150 },
  ]);
  const t = trimFood([lunch], () => true, 100);
  const [rice, chicken, veg] = t.meals[0].items;
  assert.ok(rice.g < 200 && rice.g >= 100, `rice ${rice.g} g`);
  assert.equal(chicken.g, 150, 'the protein stays');
  assert.equal(veg.g, 150, 'vegetables stay');
  assert.ok(t.cut >= 90 && t.cut <= 135, `cut ${t.cut}`);
  // Asked for too much: rice goes down to half, no further.
  const most = trimFood([lunch], () => true, 1000);
  assert.equal(most.meals[0].items[0].g, 100);
  // Meals it may not touch stay the same object.
  assert.equal(trimFood([lunch], () => false, 100).meals[0], lunch);
});

test('Making a meal smaller: whole steps, and always at least a bit smaller', () => {
  const dinner = real('dinner', [
    { food: 'rice', g: 300 },
    { food: 'chicken-breast', g: 250 },
  ]);
  const day = [real('breakfast', [{ food: 'egg', g: 100 }]), dinner];
  const smaller = shrinkMeal(day, 1, 200)[1];
  assert.ok(smaller.kcal < dinner.kcal && smaller.kcal >= dinner.kcal - 260, `${dinner.kcal} -> ${smaller.kcal}`);
  for (const it of smaller.items) assert.equal(it.g % 25, 0, `${it.food} ${it.g} g`);
  assert.ok(smaller.custom);
  // A tiny cut still changes something (2 eggs × 0.97 would round back to 2 eggs).
  const eggs = [real('breakfast', [{ food: 'egg', g: 100 }])];
  assert.ok(shrinkMeal(eggs, 0, 5)[0].kcal < eggs[0].kcal);
});

// A small random-number maker with a fixed start, so every run checks the same people.
function rng(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

test('For 2,000 different people: suggestions are foods they eat, in normal amounts, and do what they say', () => {
  const r = rng(7);
  const AVOID: FoodAvoid[] = ['vegetarian', 'noPork', 'noFish', 'noDairy', 'halal'];
  const regions = ['ZA', 'US', 'GB', 'IN', null];
  let tips = 0;
  let over = 0;
  let ownTips = 0;
  let ownOver = 0;
  let small = 0;
  let reachSmall = 0;
  for (let n = 0; n < 2000; n++) {
    const foods = FOOD_LIKES.map(f => f.v).filter(() => r() < 0.5);
    const avoid = AVOID.filter(() => r() < 0.2);
    const region = regions[Math.floor(r() * regions.length)];
    const answers = { foods: foods.length >= 3 ? foods : FOOD_LIKES.slice(0, 4).map(f => f.v), meals: [], avoid, pattern: 'snacks' as const, region };
    // Real people: 1.6 g of protein per kg, and 22 to 34 kcal per kg (losing weight to gaining).
    const kg = 50 + Math.floor(r() * 80);
    const proteinGoal = Math.round(kg * 1.6);
    const kcal = Math.min(3600, Math.max(1200, Math.round(kg * (22 + r() * 12))));
    const plan = buildMealPlan(answers, kcal);
    const day = plan.days[Math.floor(r() * 7)];
    const eaten = new Set(r() < 0.3 ? [0] : []);
    const c = coachDay(day, kcal, proteinGoal, answers, eaten, false);
    if (c?.kind !== 'protein') continue;
    tips++;
    assert.ok(c.options.length >= 2, `only ${c.options.length} suggestions for ${avoid.join(',')}`);
    if (proteinGoal - c.have <= 35) {
      small++;
      if (c.options.some(o => o.reaches)) reachSmall++;
    }
    for (const o of c.options) {
      const f = commonById(o.item.food)!;
      if (avoid.includes('vegetarian')) assert.ok(!['chicken-breast', 'tuna', 'biltong'].includes(f.id), `vegetarian got ${f.id}`);
      if (avoid.includes('noFish')) assert.notEqual(f.id, 'tuna');
      if (avoid.includes('noDairy')) assert.ok(!['shake', 'greek-yoghurt', 'cottage-cheese'].includes(f.id), `no milk got ${f.id}`);
      if (region && region !== 'ZA') assert.notEqual(f.id, 'biltong');
      assert.ok(o.kcal <= 300, `${f.id}: ${o.kcal} kcal is not a snack`);
      // Taking it: the protein goes up, a meal already eaten never changes, and "reaches" is true.
      const next = takeSuggestion(day, o, kcal, eaten, false);
      const now = dayTotals(next);
      assert.ok(now.protein > dayTotals(day).protein, `${f.id} added no protein`);
      if (eaten.size) assert.equal(next[0], day[0], 'the eaten breakfast changed');
      if (o.reaches) assert.ok(now.protein >= proteinGoal * 0.95, `${f.id} said it reaches ${proteinGoal} g but gives ${now.protein} g`);
      if (now.kcal > kcal * 1.05) over++;
    }
    // The same day as meals they made: the same promises, and never a whole meal of theirs taken away.
    const own = coachDay(day, kcal, proteinGoal, answers, eaten, true);
    if (own?.kind !== 'protein') continue;
    ownTips++;
    for (const o of own.options) {
      const next = takeSuggestion(day, o, kcal, eaten, true);
      const now = dayTotals(next);
      assert.equal(next.length, day.length + 1);
      assert.ok(now.protein > dayTotals(day).protein);
      if (eaten.size) assert.equal(next[0], day[0], 'the eaten breakfast changed');
      if (o.reaches) assert.ok(now.protein >= proteinGoal * 0.95, `own: ${o.item.food} said it reaches ${proteinGoal} g but gives ${now.protein} g`);
      if (now.kcal > kcal * 1.05) ownOver++;
    }
  }
  assert.ok(tips > 200, `the coach spoke up ${tips} times`);
  // Days up to 35 g short (most of them): one snack fixes it. Further off, the suggestions get closer.
  assert.ok(reachSmall >= small * 0.95, `only ${reachSmall} of ${small} days up to 35 g short had a suggestion that reaches the goal`);
  assert.ok(over <= tips * 3 * 0.05, `${over} of ${tips * 3} suggestions left the day over`);
  assert.ok(ownTips > 200 && ownOver <= ownTips * 3 * 0.05, `own: ${ownOver} of ${ownTips * 3} suggestions left the day over`);
  console.log(`  coach: ${tips} days short on protein; over after adding: ${over} of ${tips * 3}, own meals ${ownOver} of ${ownTips * 3}`);
});

test('Meal plans the app makes aim for the protein goal, and still fit the food goal', () => {
  const r = rng(11);
  const AVOID: FoodAvoid[] = ['vegetarian', 'noPork', 'noFish', 'noDairy', 'halal'];
  const regions = ['ZA', 'US', 'GB', 'IN', null];
  const patterns = ['three', 'snacks', 'five'] as const;
  let days = 0;
  let shortBefore = 0;
  let short = 0;
  let farShort = 0;
  let offBefore = 0;
  let off = 0;
  for (let n = 0; n < 600; n++) {
    const foods = FOOD_LIKES.map(f => f.v).filter(() => r() < 0.5);
    const avoid = AVOID.filter(() => r() < 0.2);
    const pattern = patterns[n % 3];
    const answers = { foods: foods.length >= 3 ? foods : FOOD_LIKES.slice(0, 4).map(f => f.v), meals: [], avoid, pattern, region: regions[Math.floor(r() * regions.length)] };
    const kg = 50 + Math.floor(r() * 80);
    const proteinGoal = Math.round((kg * 1.6) / 5) * 5;
    const kcal = Math.min(3600, Math.max(1200, Math.round(kg * (22 + r() * 12))));
    const before = buildMealPlan(answers, kcal);
    const after = aimProtein(before, proteinGoal);
    after.days.forEach((day, d) => {
      const was = dayTotals(before.days[d]);
      const now = dayTotals(day);
      days++;
      if (was.protein < proteinGoal * 0.95) shortBefore++;
      if (now.protein < proteinGoal * 0.95) short++;
      if (now.protein < proteinGoal * 0.7) farShort++;
      if (Math.abs(was.kcal - kcal) > kcal * 0.05) offBefore++;
      if (Math.abs(now.kcal - kcal) > kcal * 0.05) off++;
      assert.ok(now.protein >= was.protein, 'a day lost protein');
      // 3 meals a day stays 3 meals: the protein goes in a meal, not a snack.
      if (pattern === 'three') assert.equal(day.length, before.days[d].length, 'a 3-meal day got a snack');
      for (const m of day) {
        assert.ok(!m.custom, 'the app made it, so it is not marked as made by hand');
        for (const it of m.items) {
          if (avoid.includes('vegetarian')) assert.ok(!['chicken-breast', 'tuna', 'biltong'].includes(it.food), `vegetarian got ${it.food}`);
          if (avoid.includes('noDairy')) assert.ok(!['greek-yoghurt', 'cottage-cheese'].includes(it.food) && (it.food !== 'shake' || answers.foods.includes('shake')), `no milk got ${it.food}`);
        }
      }
    });
  }
  console.log(`under 95% of the protein goal: ${shortBefore} of ${days} days before, ${short} now (under 70%: ${farShort}); food off by 5%: ${offBefore} before, ${off} now`);
  assert.ok(short <= days * 0.05, `${short} of ${days} days still short on protein`);
  // Still far off: only days where nothing fits (a 1,200 kcal vegetarian day with pizza for dinner).
  assert.ok(farShort <= days * 0.005, `${farShort} days under 70%`);
  assert.ok(off <= offBefore, 'more days off their food goal than before');
  // Plans people make themselves are theirs: never changed.
  const own = { ...buildMealPlan({ foods: ['oats', 'rice'], meals: [], avoid: [], pattern: 'three' }, 2000), own: true };
  assert.equal(aimProtein(own, 150), own);
});
