// Checks the meal editor's maths (src/plan/mealPlan.ts) on every build: changing amounts, adding
// any food, the numbers it shows, the warnings, and that meals changed by hand are never touched by
// the app. Run on the laptop with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COMMON_FOODS } from '@/food/common';
import {
  addItem,
  buildMealPlan,
  DAY_OFF,
  dayChecks,
  dayTotals,
  FOOD_LIKES,
  fitOtherMeals,
  ideasFor,
  itemAmount,
  itemInfo,
  kcalForMeal,
  mealItemsText,
  mealNums,
  mealToFoods,
  newItem,
  rebuildMealPlan,
  sizeIdea,
  stepItem,
  withTotals,
} from '@/plan/mealPlan';
import type { MealAnswers, MealItem, PlanMeal } from '@/store/types';

const A: MealAnswers = { foods: FOOD_LIKES.map(f => f.v), meals: ['eggtoast', 'curry'], avoid: [], pattern: 'snacks' };
const off = (meals: PlanMeal[], target: number) => Math.abs(dayTotals(meals).kcal - target) / target;

test('everyday foods: protein, carbs and fat add up to the calories', () => {
  for (const f of COMMON_FOODS) {
    assert.ok(f.carbs >= 0 && f.carbs <= 100 && f.fat >= 0 && f.fat <= 100, `${f.id}: ${f.carbs} g carbs, ${f.fat} g fat`);
    assert.ok(f.protein + f.carbs + f.fat <= 101, `${f.id}: more than 100 g of nutrients in 100 g`);
    if (['beer', 'wine', 'cider', 'spirits'].includes(f.id)) continue; // most of their energy is alcohol
    // 4 kcal per gram of protein and carbs, 9 per gram of fat (fibre makes fruit and veg read a bit high).
    const sum = f.protein * 4 + f.carbs * 4 + f.fat * 9;
    assert.ok(Math.abs(sum - f.kcal) <= Math.max(10, f.kcal * 0.15), `${f.id}: ${sum.toFixed(0)} kcal from nutrients vs ${f.kcal}`);
  }
});

test('+ and − change a food by a sensible step, never below one step', () => {
  const egg: MealItem = { food: 'egg', g: 150 };
  assert.equal(stepItem(egg, 1).g, 200); // 3 eggs -> 4
  assert.equal(stepItem(egg, -1).g, 100);
  assert.equal(itemAmount(egg), '3');
  let one: MealItem = { food: 'egg', g: 50 };
  one = stepItem(one, -1);
  assert.equal(one.g, 50, 'one egg can only be taken out with the cross');
  assert.equal(stepItem({ food: 'rice', g: 165 }, 1).g, 175, 'rice moves in 25 g steps, onto round numbers');
  assert.equal(stepItem({ food: 'rice', g: 165 }, -1).g, 150);
  assert.equal(stepItem({ food: 'peanut-butter', g: 16 }, 1).g, 20);
  assert.equal(itemAmount({ food: 'avocado', g: 100 }), '½');
  assert.equal(itemAmount({ food: 'potato', g: 255 }), '1½');
  assert.equal(itemAmount({ food: 'rice', g: 165 }), '165 g');
  assert.equal(itemAmount({ food: 'milk', g: 125 }), '125 ml');
  assert.equal(stepItem({ food: 'own', g: 1, own: { name: 'Mom\'s stew', portion: '1 plate', each: { kcal: 450 } } }, 1).g, 1.5);
});

test('adding a food: one normal portion, or more of it when it is already in the meal', () => {
  assert.deepEqual(newItem('egg'), { food: 'egg', g: 50 });
  assert.deepEqual(newItem('rice'), { food: 'rice', g: 160 });
  assert.deepEqual(newItem('avocado'), { food: 'avocado', g: 100 });
  assert.equal(newItem('nothing'), null);
  const items: MealItem[] = [{ food: 'egg', g: 100 }];
  assert.deepEqual(addItem(items, { food: 'egg', g: 50 }), [{ food: 'egg', g: 150 }]);
  assert.equal(addItem(items, { food: 'bacon', g: 32 }).length, 2);
});

test('the numbers shown are the numbers "I ate it" adds, for everyday and own foods', () => {
  const m = withTotals({
    idea: 'eggToast',
    slot: 'breakfast',
    kcal: 0,
    protein: 0,
    custom: true,
    items: [
      { food: 'egg', g: 150 },
      { food: 'brown-bread', g: 120 },
      { food: 'own', g: 2, own: { name: 'Rusk from the shop', portion: '1 rusk', each: { kcal: 140, protein: 2.5 } } },
      { food: 'own', g: 40, own: { name: 'Granola (Brand)', unit: 'g', per100: { kcal: 450, protein: 10, carbs: 60, fat: 18 } } },
    ],
  });
  // 3 eggs 215 + 4 slices 296 + 2 rusks 280 + 40 g granola 180 (each rounded, like the diary)
  assert.equal(m.kcal, 971);
  assert.equal(m.protein, Math.round(18.9 + 15.6 + 5 + 4));
  const foods = mealToFoods(m, 'x');
  assert.equal(foods.length, 4);
  assert.equal(foods.reduce((s, f) => s + f.kcal, 0), m.kcal, 'the plan shows exactly what the diary will count');
  assert.equal(foods[2].kcal, 280);
  assert.equal(foods[2].amount, undefined, 'portion foods have no grams');
  assert.equal(foods[3].amount, 40);
  assert.deepEqual(foods[3].per100, { kcal: 450, protein: 10, carbs: 60, fat: 18 });
  assert.equal(mealItemsText(m), '3 × Egg · 4 × Brown bread or toast · 2 × Rusk from the shop · 40 g Granola (Brand)');
  const n = mealNums(m.items);
  assert.ok(n.carbs > 70 && n.fat > 20);
  assert.equal(itemInfo(m.items[3]).unit, 'g');
});

test('one of the more foods (found by searching) works in a meal like an everyday food', () => {
  // Plans keep foods by id, so this id (Latte, from USDA FoodData Central) must never change.
  const latte = newItem('f92101900')!;
  assert.deepEqual(latte, { food: 'f92101900', g: 355 });
  assert.equal(itemAmount(latte), '355 ml');
  assert.equal(stepItem(latte, 1).g, 375);
  const m = withTotals({ idea: 'eggToast', slot: 'breakfast', kcal: 0, protein: 0, custom: true, items: [latte, { food: 'egg', g: 100 }] });
  const foods = mealToFoods(m, 'x');
  assert.deepEqual([foods[0].name, foods[0].amount, foods[0].unit], ['Latte', 355, 'ml']);
  assert.equal(foods.reduce((s, f) => s + f.kcal, 0), m.kcal, 'the plan shows exactly what the diary will count');
  const n = itemInfo(latte).nums;
  assert.ok(n.carbs > 0 && n.fat > 0, 'carbs and fat are counted too');
});

test('warnings: too much, too little, low protein, very big or small meals', () => {
  const plan = buildMealPlan(A, 2150);
  const day = plan.days[0];
  // The app's own days never warn about calories.
  for (const d of plan.days) assert.deepEqual(dayChecks(d, 2150, 0), []);
  const big = day.map((m, i) => (i === 0 ? withTotals({ ...m, custom: true, items: [...m.items, { food: 'peanut-butter', g: 160 }] }) : m));
  const c = dayChecks(big, 2150, 0, 0);
  assert.equal(c[0].kind, 'over');
  assert.ok(c.some(x => x.kind === 'bigMeal'), 'a 1,400 kcal breakfast is a very big meal');
  const small = day.map((m, i) => (m.slot !== 'snack' && i < 2 ? withTotals({ ...m, custom: true, items: [{ food: 'apple', g: 182 }] }) : m));
  assert.equal(dayChecks(small, 2150, 0)[0].kind, 'under');
  assert.ok(dayChecks(small, 2150, 0, 0).some(x => x.kind === 'smallMeal'));
  assert.ok(dayChecks(day, 2150, 500).some(x => x.kind === 'protein'));
  assert.ok(!dayChecks(day, 2150, 0).some(x => x.kind === 'protein'), 'no protein goal: no protein warning');
  const snack = { idea: 'peanuts', slot: 'snack' as const, kcal: 0, protein: 0, items: [{ food: 'peanuts', g: 150 }] };
  assert.ok(dayChecks([withTotals(snack)], 2150, 0, 0).some(x => x.kind === 'bigSnack'));
});

test('"Fit my other meals" fixes the day, and never changes eaten meals or ones changed by hand', () => {
  let fixed = 0;
  let tried = 0;
  // Someone adds to breakfast by hand (+120 to +600 kcal), or takes most of it away, and has already
  // eaten the first snack.
  const changes: MealItem[][] = [[{ food: 'cheese', g: 30 }], [{ food: 'cheese', g: 40 }, { food: 'egg', g: 50 }], [{ food: 'cheese', g: 60 }, { food: 'bacon', g: 64 }], []];
  for (const pattern of ['three', 'snacks', 'five'] as const) {
    for (const target of [1500, 1800, 2150, 2500, 3000]) {
      const plan = buildMealPlan({ ...A, pattern }, target);
      for (let d = 0; d < 7; d++) {
        const day = plan.days[d];
        const b = day.findIndex(m => m.slot === 'breakfast');
        for (const extra of changes) {
          const items = extra.length ? [...day[b].items, ...extra] : day[b].items.slice(0, 1);
          const mine = day.map((m, i) => (i === b ? withTotals({ ...m, custom: true, items }) : m));
          const eaten = new Set(day.map((m, i) => (m.slot === 'snack' ? i : -1)).filter(i => i >= 0).slice(0, 1));
          const next = fitOtherMeals(plan, mine, new Set([...eaten, b]));
          const last = Math.max(b, ...eaten);
          for (let i = 0; i <= last; i++) assert.equal(next[i].slot, mine[i].slot, 'a meal moved before an eaten one');
          assert.deepEqual(next[b], mine[b], 'the meal changed by hand stayed');
          for (const i of eaten) assert.deepEqual(next[i], mine[i], 'an eaten meal changed');
          assert.ok(off(next, target) <= off(mine, target) + 0.005, 'fitting made it worse');
          // A breakfast of 1,000+ kcal on a 1,500 kcal day can't be made up for: the app says so.
          if (mine[b].kcal > target * 0.45) continue;
          tried++;
          if (off(next, target) <= DAY_OFF) fixed++;
        }
      }
    }
  }
  assert.ok(fixed / tried >= 0.97, `only ${fixed} of ${tried} days fixed`);
});

test('ready-made meals to pick: every one sized to fit, only food they eat', () => {
  const veg: MealAnswers = { ...A, avoid: ['vegetarian'] };
  const plan = buildMealPlan(veg, 2150);
  for (const slot of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
    const ids = ideasFor(plan, slot);
    assert.ok(ids.length >= 3, `only ${ids.length} ideas for ${slot}`);
    const day = plan.days[0];
    const i = day.findIndex(m => m.slot === slot);
    if (i < 0) continue;
    const kcal = kcalForMeal(day, i, plan.kcal);
    for (const id of ids) {
      const m = sizeIdea(plan, id, slot, kcal)!;
      assert.ok(m && m.slot === slot && m.items.length);
      for (const it of m.items) assert.ok(!['chicken-breast', 'chicken', 'mince', 'steak', 'fish', 'tuna', 'beef-stew', 'burger', 'wrap', 'biltong'].includes(it.food), `${id} has ${it.food}`);
    }
  }
});

test('a new food goal keeps the meals someone changed by hand', () => {
  const plan = buildMealPlan(A, 2150);
  const mine = withTotals({ ...plan.days[2][0], custom: true, items: [{ food: 'oats', g: 300 }, { food: 'banana', g: 118 }] });
  plan.days[2] = plan.days[2].map((m, i) => (i === 0 ? mine : m));
  const next = rebuildMealPlan(plan, 2400);
  assert.equal(next.kcal, 2400);
  assert.deepEqual(next.days[2][0], mine);
  assert.ok(off(next.days[2], 2400) <= 0.06, `day 3 ${dayTotals(next.days[2]).kcal} vs 2400`);
  assert.ok(!next.days[1].some(m => m.custom));
});

test('A planned day adds up to exactly what "Calories eaten" shows once it is all eaten', () => {
  for (const pattern of ['three', 'snacks', 'five'] as const) {
    for (const target of [1400, 1800, 2150, 2600, 3200]) {
      const plan = buildMealPlan({ ...A, pattern }, target);
      for (const day of plan.days) {
        const planned = day.reduce((s, m) => s + m.kcal, 0);
        const logged = day.flatMap(m => mealToFoods(m, 'x')).reduce((s, f) => s + f.kcal, 0);
        assert.equal(planned, logged, `${pattern} ${target}`);
        const plannedP = day.reduce((s, m) => s + m.protein, 0);
        const loggedP = day.flatMap(m => mealToFoods(m, 'x')).reduce((s, f) => s + (f.protein ?? 0), 0);
        assert.ok(Math.abs(plannedP - loggedP) <= day.length * 0.5 + 0.01, 'protein within rounding');
      }
    }
  }
});
