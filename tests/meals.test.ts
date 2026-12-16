// Checks the meal plans (src/plan/mealPlan.ts) for thousands of different people, on every build:
// days add up to the food goal, portions are normal, and nobody gets food they don't eat.
// Run on the laptop with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { commonById } from '@/food/common';
import { addItem, addOwnMeal, buildMealPlan, dayTotals, FOOD_LIKES, MEAL_LIKES, mealToFoods, ownMealPlan, rebuildMealPlan, swapMeal, withTotals } from '@/plan/mealPlan';
import type { EatPattern, FoodAvoid, FoodLike, MealAnswers, MealLike, PlanMeal } from '@/store/types';

// Kept separate from the app's own lists on purpose, so a mistake there gets caught here.
const MEAT = ['chicken-breast', 'chicken', 'mince', 'steak', 'boerewors', 'biltong', 'beef-stew', 'burger', 'wrap', 'bacon'];
const FISH = ['fish', 'tuna'];
const PORK = ['bacon', 'boerewors'];
const DAIRY = ['milk', 'yoghurt', 'cheese', 'pizza', 'pancake'];
const PIECES = ['egg', 'brown-bread', 'banana', 'apple', 'pancake', 'wrap', 'burger', 'pizza', 'chicken', 'fish', 'yoghurt'];

// A small random-number maker with a fixed start, so every run checks the same people.
function rng(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}
const pickSome = <T,>(r: () => number, list: readonly T[], min: number) => {
  const out = list.filter(() => r() < 0.5);
  while (out.length < min) {
    const x = list[Math.floor(r() * list.length)];
    if (!out.includes(x)) out.push(x);
  }
  return out;
};

const PATTERNS: EatPattern[] = ['three', 'snacks', 'five'];
const AVOIDS: FoodAvoid[][] = [[], ['vegetarian'], ['noPork'], ['halal'], ['noFish'], ['noDairy'], ['vegetarian', 'noDairy']];
const TARGETS = [1200, 1500, 1800, 2150, 2500, 3000, 3500];

function* people(count: number) {
  const r = rng(42);
  for (let i = 0; i < count; i++) {
    const a: MealAnswers = {
      foods: pickSome<FoodLike>(r, FOOD_LIKES.map(f => f.v), 3),
      meals: pickSome<MealLike>(r, MEAL_LIKES.map(m => m.v), 0),
      avoid: AVOIDS[Math.floor(r() * AVOIDS.length)],
      pattern: PATTERNS[Math.floor(r() * PATTERNS.length)],
    };
    yield { a, target: TARGETS[Math.floor(r() * TARGETS.length)] };
  }
}

/** How far a day is from the target, as a share (0.03 = 3%). */
const off = (meals: PlanMeal[], target: number) => Math.abs(dayTotals(meals).kcal - target) / target;

test('Kyle\'s screen: a banana is one banana, nothing silly, the day adds up', () => {
  const a: MealAnswers = { foods: ['chicken', 'beef', 'eggs', 'bread', 'fruit', 'dairy', 'salad'], meals: ['eggtoast', 'burger', 'bigsalad'], avoid: [], pattern: 'snacks' };
  for (const target of [2150, 2760]) {
    const plan = buildMealPlan(a, target);
    for (const day of plan.days) {
      assert.ok(off(day, target) <= 0.05, `day ${dayTotals(day).kcal} vs ${target}`);
      for (const m of day) {
        if (m.idea === 'banana') assert.deepEqual(m.items, [{ food: 'banana', g: 118 }]);
        assert.ok(m.slot !== 'snack' || m.kcal <= 350, `snack ${m.idea} ${m.kcal}`);
      }
    }
  }
});

test('thousands of people: days add up, portions are normal, only food they eat', () => {
  const everyday: number[] = []; // targets up to 2,500 kcal: almost everyone
  const big: number[] = []; // 3,000+ kcal: large, very active people
  let days = 0;
  for (const { a, target } of people(3000)) {
    const plan = buildMealPlan(a, target);
    assert.equal(plan.days.length, 7);
    for (const day of plan.days) {
      days++;
      assert.ok(day.length >= 2, `a day with ${day.length} meals ${JSON.stringify(a)}`);
      (target <= 2500 ? everyday : big).push(off(day, target));
      for (const m of day) {
        const where = `${m.idea} ${m.kcal} kcal (target ${target}) ${JSON.stringify(a)}`;
        // Normal portions.
        if (m.slot === 'snack') assert.ok(m.kcal <= 350, `big snack: ${where}`);
        else assert.ok(m.kcal <= Math.max(1100, target * 0.5) * 1.03, `huge meal: ${where}`);
        assert.ok(m.kcal >= 40, `tiny meal: ${where}`);
        for (const it of m.items) {
          const f = commonById(it.food);
          if (!f) assert.fail(`unknown food ${it.food}`);
          assert.ok(it.g > 0 && it.g <= 600, `odd amount ${it.g} g of ${it.food}: ${where}`);
          // Pieces (eggs, slices, bananas…) are whole, or halves.
          if (PIECES.includes(it.food)) {
            const n = it.g / f.g;
            assert.ok(Math.abs(n * 2 - Math.round(n * 2)) < 0.01, `${n} x ${it.food}: ${where}`);
          }
          // Nothing they don't eat.
          if (a.avoid.includes('vegetarian')) assert.ok(!MEAT.includes(it.food) && !FISH.includes(it.food), `meat for a vegetarian: ${where}`);
          if (a.avoid.includes('noPork') || a.avoid.includes('halal')) assert.ok(!PORK.includes(it.food), `pork: ${where}`);
          if (a.avoid.includes('noFish')) assert.ok(!FISH.includes(it.food), `fish: ${where}`);
          if (a.avoid.includes('noDairy')) assert.ok(!DAIRY.includes(it.food), `dairy: ${where}`);
        }
        // "I ate it" adds exactly this meal to the diary.
        const added = mealToFoods(m, 'x').reduce((s, f) => s + f.kcal, 0);
        assert.ok(Math.abs(added - m.kcal) <= m.items.length, `diary ${added} vs meal ${m.kcal}: ${where}`);
      }
    }
  }
  const share = (list: number[], limit: number) => list.filter(x => x <= limit).length / list.length;
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  console.log(`days within 5%: everyday ${pct(share(everyday, 0.05))}, big ${pct(share(big, 0.05))}; within 10%: big ${pct(share(big, 0.1))}`);
  // Everyday targets: almost every day within 5%, and none off by more than 15%, even for
  // picky eaters with only a few foods ticked.
  assert.ok(share(everyday, 0.05) >= 0.97, `only ${pct(share(everyday, 0.05))} of everyday days within 5%`);
  assert.ok(share(everyday, 0.15) === 1, `an everyday day is more than 15% off`);
  // Very big targets with few foods can come up short (the app then says so), but most days fit.
  assert.ok(share(big, 0.05) >= 0.8, `only ${pct(share(big, 0.05))} of big days within 5%`);
  assert.ok(share(big, 0.1) >= 0.9, `only ${pct(share(big, 0.1))} of big days within 10%`);
  assert.ok(days === 21000);
});

test('Swap keeps the day adding up and never changes eaten meals', () => {
  for (const { a, target } of people(600)) {
    const plan = buildMealPlan(a, target);
    for (let d = 0; d < 7; d++) {
      for (let i = 0; i < plan.days[d].length; i++) {
        const eaten = new Set(i > 0 ? [0] : []);
        const next = swapMeal(plan, d, i, eaten);
        if (!next) continue; // nothing else fits: the app says so
        if (i > 0) assert.deepEqual(next[0], plan.days[d][0], 'an eaten meal changed');
        assert.ok(off(next, target) <= Math.max(0.15, off(plan.days[d], target) + 0.05), `swap made day ${dayTotals(next).kcal} vs ${target}: ${JSON.stringify(a)} day ${d} meal ${i} | ${plan.days[d].map(m => m.idea + ':' + m.kcal).join(' ')} -> ${next.map(m => m.idea + ':' + m.kcal).join(' ')}`);
      }
    }
  }
});

test('outside southern Africa, plans never suggest pap, biltong or other local foods', () => {
  const foods: FoodLike[] = FOOD_LIKES.map(f => f.v); // likes everything, pap included
  for (const pattern of ['three', 'snacks', 'five'] as EatPattern[]) {
    for (const region of ['US', 'GB', 'DE', 'IN', 'AU', null]) {
      const a: MealAnswers = { foods: region ? foods : [], meals: [], avoid: [], pattern, region };
      const plan = buildMealPlan(a, 2400);
      const used = plan.days.flat().flatMap(m => m.items.map(it => it.food));
      for (const id of used) {
        const f = commonById(id);
        if (region) assert.ok(!f?.local, `${region}: ${id} is a southern African food`);
      }
      if (region) assert.ok(!used.includes('biltong'), `${region} got biltong`);
    }
    // In South Africa nothing changes: no beef jerky, biltong instead.
    const za = buildMealPlan({ foods, meals: [], avoid: [], pattern, region: 'ZA' }, 2400);
    assert.ok(!za.days.flat().some(m => m.items.some(it => it.food === 'jerky')), 'ZA got jerky');
  }
});

test('Make my own meals: meals go in the right order, the numbers add up, and the app never changes them', () => {
  // Adding meals: breakfast, lunch and dinner first (each in its place in the day), then snacks at the end.
  let day: PlanMeal[] = [];
  for (let i = 0; i < 5; i++) day = addOwnMeal(day);
  assert.deepEqual(day.map(m => m.slot), ['breakfast', 'lunch', 'dinner', 'snack', 'snack']);
  const noLunch = addOwnMeal([day[0], day[2]]);
  assert.deepEqual(noLunch.map(m => m.slot), ['breakfast', 'lunch', 'dinner']);

  // 150 g rice + 200 g chicken breast: exactly what goes into the food diary.
  const lunch = withTotals({ ...day[1], items: addItem(addItem([], { food: 'rice', g: 150 }), { food: 'chicken-breast', g: 200 }) });
  assert.equal(lunch.kcal, Math.round((130 * 150) / 100) + Math.round((165 * 200) / 100));
  assert.equal(lunch.kcal, mealToFoods(lunch, '').reduce((s, f) => s + f.kcal, 0));
  // Adding the same food again makes it more, instead of a second line.
  assert.deepEqual(addItem(lunch.items, { food: 'rice', g: 50 }).map(i => i.g), [200, 200]);

  const answers: MealAnswers = { foods: [], meals: [], avoid: [], pattern: 'three' };
  const plan = ownMealPlan([[day[0], lunch, day[2]], [], [], [], [], [], []], 2000, answers);
  assert.equal(plan.own, true);
  assert.equal(plan.days.length, 7);
  assert.deepEqual(plan.days[0].map(m => m.slot), ['lunch'], 'meals with no food are left out');
  assert.ok(plan.days[0].every(m => m.custom));

  // A new food goal (check-in, new workout plan) keeps your meals exactly as you made them.
  const next = rebuildMealPlan(plan, 2400);
  assert.equal(next.kcal, 2400);
  assert.deepEqual(next.days, plan.days);
  assert.equal(next.own, true);
});
