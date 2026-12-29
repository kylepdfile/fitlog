// Checks the meal plans (src/plan/mealPlan.ts) for thousands of different people, on every build:
// days add up to the food goal, portions are normal, and nobody gets food they don't eat.
// Run on the laptop with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { commonById } from '@/food/common';
import { addItem, addOwnMeal, buildMealPlan, dayTotals, FOOD_LIKES, fromMyMeal, itemAmount, mealItemsText, MEAL_LIKES, mealMatches, mealToFoods, nextMealSlot, ownMealPlan, rebuildMealPlan, setMealSlot, swapMeal, withTotals } from '@/plan/mealPlan';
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

test('protein shakes: only for people who ticked them, with milk when they drink it, water when they don\'t', () => {
  const drinksMilk = (a: MealAnswers) => a.foods.includes('dairy') && !a.avoid.includes('noDairy');
  let shakes = 0;
  for (const { a, target } of people(3000)) {
    for (const m of buildMealPlan(a, target).days.flat()) {
      const scoop = m.items.find(it => it.food === 'shake');
      if (!scoop) continue;
      shakes++;
      const where = `${m.idea} ${m.items.map(it => `${it.food} ${it.g}`).join(', ')} ${JSON.stringify(a)}`;
      // Never for someone who didn't tick protein shakes, however few foods they ticked.
      assert.ok(a.foods.includes('shake'), `a shake they didn't ask for: ${where}`);
      // One to two scoops (halves are fine).
      const n = scoop.g / 30;
      assert.ok(n >= 1 && n <= 2 && Math.abs(n * 2 - Math.round(n * 2)) < 0.01, `${n} scoops: ${where}`);
      if (m.idea === 'shakeMilk' || m.items.some(it => it.food === 'milk')) assert.ok(drinksMilk(a), `milk: ${where}`);
      if (m.idea === 'shakeWater') assert.ok(!drinksMilk(a), `water when milk is fine: ${where}`);
    }
  }
  assert.ok(shakes > 500, `only ${shakes} shakes`);

  // Likes it all: the snack is a scoop with a glass of milk, and the breakfast shake is a real breakfast.
  const all: MealAnswers = { foods: ['shake', 'dairy', 'fruit', 'eggs', 'oats', 'nuts', 'chicken', 'rice', 'bread'], meals: [], avoid: [], pattern: 'snacks' };
  const withMilk = buildMealPlan(all, 2400).days.flat();
  assert.deepEqual(withMilk.find(m => m.idea === 'shakeMilk')?.items, [{ food: 'shake', g: 30 }, { food: 'milk', g: 250 }]);
  assert.equal(mealItemsText(withMilk.find(m => m.idea === 'shakeMilk')!), '1 scoop Protein shake · 250 ml Milk');
  assert.deepEqual([30, 45, 60].map(g => itemAmount({ food: 'shake', g })), ['1 scoop', '1½ scoops', '2 scoops']);
  assert.ok(!withMilk.some(m => m.idea === 'shakeWater'), 'water shake for a milk drinker');
  assert.deepEqual(withMilk.find(m => m.idea === 'shakeBreakfast')?.items.map(it => it.food), ['shake', 'banana', 's8120', 'milk', 'peanut-butter']);

  // No dairy: shaken with water, and the breakfast shake has no milk.
  const noDairy = buildMealPlan({ ...all, avoid: ['noDairy'] }, 2400).days.flat();
  assert.deepEqual(noDairy.find(m => m.idea === 'shakeWater')?.items, [{ food: 'shake', g: 30 }]);
  assert.ok(!noDairy.some(m => m.idea === 'shakeMilk' || m.items.some(it => it.food === 'milk')), 'milk for someone with no dairy');
  assert.deepEqual(noDairy.find(m => m.idea === 'shakeBreakfast')?.items.map(it => it.food), ['shake', 'banana', 's8120', 'peanut-butter']);

  // Without the shake tick nothing changes, even for a picky eater whose plan has to borrow other foods.
  for (const foods of [all.foods.filter(f => f !== 'shake'), ['fruit', 'chicken', 'dairy'] as FoodLike[]]) {
    const plan = buildMealPlan({ foods, meals: [], avoid: [], pattern: 'five' }, 2000).days.flat();
    assert.ok(!plan.some(m => m.items.some(it => it.food === 'shake')), `a shake for ${foods.join(', ')}`);
  }
});

test('Make my own meals: meals go in the right order, the numbers add up, and the app never changes them', () => {
  // Adding meals: breakfast, lunch and dinner first (each in its place in the day), then snacks at the end.
  let day: PlanMeal[] = [];
  for (let i = 0; i < 5; i++) day = addOwnMeal(day);
  assert.deepEqual(day.map(m => m.slot), ['breakfast', 'lunch', 'dinner', 'snack', 'snack']);
  const noLunch = addOwnMeal([day[0], day[2]]);
  assert.deepEqual(noLunch.map(m => m.slot), ['breakfast', 'lunch', 'dinner']);
  // Picking the meal yourself: a second lunch goes after the first, a breakfast goes first.
  assert.deepEqual(addOwnMeal(day, 'lunch').map(m => m.slot), ['breakfast', 'lunch', 'lunch', 'dinner', 'snack', 'snack']);
  assert.deepEqual(addOwnMeal([day[1], day[3]], 'breakfast').map(m => m.slot), ['breakfast', 'lunch', 'snack']);
  assert.equal(nextMealSlot(day), 'snack');
  assert.equal(nextMealSlot([day[0], day[2]]), 'lunch');

  // Changing what a meal is: a snack after dinner becomes lunch (moves before dinner, keeps its food),
  // lunch becomes a snack (stays where it is), and the same meal again changes nothing.
  const snackWithFood = withTotals({ ...day[3], items: [{ food: 'banana', g: 118 }] });
  const ordered = [day[0], day[2], snackWithFood];
  const toLunch = setMealSlot(ordered, 2, 'lunch');
  assert.deepEqual(toLunch.map(m => m.slot), ['breakfast', 'lunch', 'dinner']);
  assert.deepEqual(toLunch[1].items, snackWithFood.items);
  assert.equal(toLunch[1].kcal, snackWithFood.kcal);
  assert.deepEqual(setMealSlot(toLunch, 1, 'snack').map(m => m.slot), ['breakfast', 'snack', 'dinner']);
  // Two snacks between breakfast and dinner: lunch goes between them (morning snack, lunch, afternoon snack).
  const snacky = [day[0], day[3], day[4], day[2]];
  assert.deepEqual(addOwnMeal(snacky, 'lunch').map(m => m.slot), ['breakfast', 'snack', 'lunch', 'snack', 'dinner']);
  const lastToLunch = setMealSlot([day[0], day[3], day[4], day[2], { ...day[3], idea: 'late' }], 4, 'lunch');
  assert.deepEqual(lastToLunch.map(m => m.slot), ['breakfast', 'snack', 'lunch', 'snack', 'dinner']);
  assert.equal(lastToLunch[2].idea, 'late');
  assert.equal(setMealSlot(toLunch, 1, 'lunch'), toLunch);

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

test('A meal never says a food it doesn’t have (“Chicken, rice and broccoli” without vegetables)', async () => {
  const { mealNameKey, OTHER_NAMES } = await import('@/plan/mealNames');
  const en = (await import('@/i18n/en')).default;
  const names = en.planMaker.idea;
  for (const key of OTHER_NAMES) assert.ok(names[key], `no words for ${key}`);
  // Someone who eats chicken and rice but didn't tick vegetables: no broccoli, and the name says so.
  const noVeg: MealAnswers = { foods: ['chicken', 'rice', 'eggs', 'oats', 'fruit', 'dairy'], meals: [], avoid: [], pattern: 'three' };
  const withVeg: MealAnswers = { ...noVeg, foods: [...noVeg.foods, 'veg'] };
  const find = (a: MealAnswers) => buildMealPlan(a, 2400).days.flat().find(m => m.idea === 'chickenRice');
  const plain = find(noVeg);
  const full = find(withVeg);
  assert.ok(plain && full, 'chicken and rice is in both plans');
  assert.ok(!plain.items.some(it => it.food === 'broccoli'));
  assert.equal(names[mealNameKey(plain)], 'Chicken and rice');
  assert.equal(names[mealNameKey(full)], 'Chicken, rice and broccoli');
  // Fish: with vegetables, with potatoes only, or on its own.
  const fish = (foods: string[]): PlanMeal => withTotals({ idea: 'fishVeg', slot: 'dinner', items: foods.map(food => ({ food, g: 100 })), kcal: 0, protein: 0, carbs: 0, fat: 0 });
  assert.equal(names[mealNameKey(fish(['fish', 'potato', 'veg']))], 'Fish with vegetables');
  assert.equal(names[mealNameKey(fish(['fish', 'veg']))], 'Fish with vegetables');
  assert.equal(names[mealNameKey(fish(['fish', 'potato']))], 'Fish and potatoes');
  assert.equal(names[mealNameKey(fish(['fish']))], 'Fish fillet');
  // Every other meal keeps its own name.
  assert.equal(mealNameKey({ idea: 'stewRice', items: [] }), 'stewRice');
});

test('A meal you saved can go in the meal plan: same name, same foods, same calories', () => {
  // Like Kyle's: one food typed in by hand (600 kcal), and a scanned food with numbers per 100 g.
  const saved = {
    name: 'Homemade steak/potatoes',
    items: [
      { name: 'Steak and potatoes', kcal: 600, protein: 42 },
      { name: 'Greek yoghurt', brand: 'Clover', kcal: 133, protein: 14.2, amount: 175, unit: 'g' as const, per100: { kcal: 76, protein: 8.1, carbs: 4, fat: 3 } },
    ],
  };
  const m = fromMyMeal(saved, 'dinner');
  assert.equal(m.name, 'Homemade steak/potatoes');
  assert.equal(m.slot, 'dinner');
  assert.equal(m.idea, 'own');
  assert.ok(m.custom, "it's theirs: the app never resizes it");
  assert.equal(itemAmount(m.items[0]), '1');
  assert.equal(itemAmount(m.items[1]), '175 g');
  assert.equal(mealItemsText(m), '1 × Steak and potatoes · 175 g Greek yoghurt (Clover)');
  // "I ate it" logs the same calories as adding the saved meal on the Food screen.
  assert.equal(m.kcal, 600 + 133);
  assert.equal(mealToFoods(m, 'x').reduce((s, f) => s + f.kcal, 0), m.kcal);
  assert.equal(m.protein, Math.round(42 + 14.2));

  // The search finds meals by their name or by a food in them, big or small letters.
  assert.ok(mealMatches(m, m.name!, 'steak'));
  assert.ok(mealMatches(m, m.name!, 'YOGHURT'));
  assert.ok(mealMatches(m, m.name!, '  '));
  assert.ok(!mealMatches(m, m.name!, 'chicken'));
  const curry = withTotals({ idea: 'chickenCurry', slot: 'dinner', items: [{ food: 'chicken-breast', g: 150 }, { food: 'rice', g: 160 }], kcal: 0, protein: 0 });
  assert.ok(mealMatches(curry, 'Chicken curry with rice', 'rice'));
  assert.ok(mealMatches(curry, 'Chicken curry with rice', 'curry'));
});
