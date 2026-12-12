// Makes a 7-day meal plan from the Plans questions: the foods and meals someone likes, what they
// don't eat, and how they like to eat. Every day adds up to the food target from their plan
// (the number on the welcome graph). Meals are built from FitLog's everyday foods, so
// "I ate it" can add them to the food diary with real numbers.
import { commonById, commonToFood } from '@/food/common';
import type { EatPattern, FoodAvoid, FoodItem, FoodLike, Meal, MealAnswers, MealLike, MealPlan, PlanMeal } from '@/store/types';
import type { PlanPhoto } from './photos';

type Slot = 'b' | 'l' | 'd' | 's';
/** A food in an idea: [everyday food id, portions, only-if-liked tag]. */
type Part = [food: string, portions: number, ifLiked?: FoodLike];

interface Idea {
  id: string;
  slots: Slot[];
  photo: PlanPhoto;
  needs: FoodLike[]; // must all be liked
  parts: Part[];
  like?: MealLike; // the "which meals sound good?" tick it belongs to
  grow?: boolean; // a snack that can be a double portion for big eaters (its name has no count)
}

// prettier-ignore
const IDEAS: Idea[] = [
  // Breakfast
  { id: 'oats', slots: ['b'], photo: 'oatsfruit', needs: ['oats', 'fruit'], like: 'oatsfruit', parts: [['oats', 1], ['banana', 1], ['milk', 0.5, 'dairy']] },
  { id: 'eggToast', slots: ['b'], photo: 'eggtoast', needs: ['eggs', 'bread'], like: 'eggtoast', parts: [['egg', 2], ['brown-bread', 2]] },
  { id: 'pancakes', slots: ['b'], photo: 'pancakes', needs: [], like: 'pancakes', parts: [['pancake', 2], ['banana', 1, 'fruit']] },
  { id: 'yoghurtBowl', slots: ['b'], photo: 'yoghurt', needs: ['dairy', 'fruit'], parts: [['yoghurt', 1], ['strawberries', 1], ['oats', 0.3, 'oats']] },
  { id: 'pbToast', slots: ['b', 's'], photo: 'pbtoast', needs: ['bread', 'nuts'], parts: [['brown-bread', 2], ['peanut-butter', 1], ['banana', 1, 'fruit']] },
  { id: 'avoToast', slots: ['b'], photo: 'avocado', needs: ['bread', 'avocado'], parts: [['brown-bread', 2], ['avocado', 0.5], ['egg', 1, 'eggs']] },
  { id: 'oatsPlain', slots: ['b'], photo: 'oats', needs: ['oats'], parts: [['oats', 1], ['milk', 0.5, 'dairy'], ['peanut-butter', 1, 'nuts'], ['banana', 1, 'fruit']] },
  { id: 'scrambledEggs', slots: ['b'], photo: 'eggs', needs: ['eggs'], parts: [['egg', 3], ['brown-bread', 2, 'bread'], ['tomato', 1, 'veg']] },
  { id: 'softPap', slots: ['b'], photo: 'mielies', needs: ['pap'], parts: [['pap', 1], ['milk', 0.5, 'dairy'], ['banana', 1, 'fruit']] },
  // Lunch (and some dinners)
  { id: 'chickenWrap', slots: ['l'], photo: 'wrap', needs: ['chicken'], like: 'wrap', parts: [['wrap', 1], ['salad', 1, 'salad']] },
  { id: 'chickenSandwich', slots: ['l'], photo: 'sandwich', needs: ['bread', 'chicken'], like: 'sandwich', parts: [['brown-bread', 2], ['chicken-breast', 0.7], ['tomato', 0.5, 'veg']] },
  { id: 'tunaSandwich', slots: ['l'], photo: 'sandwich', needs: ['bread', 'fish'], like: 'sandwich', parts: [['brown-bread', 2], ['tuna', 0.5], ['tomato', 0.5, 'veg']] },
  { id: 'cheeseSandwich', slots: ['l'], photo: 'sandwich', needs: ['bread', 'cheese'], like: 'sandwich', parts: [['brown-bread', 2], ['cheese', 2], ['tomato', 1, 'veg']] },
  { id: 'bigSalad', slots: ['l', 'd'], photo: 'bigsalad', needs: ['salad'], like: 'bigsalad', parts: [['salad', 1.5], ['chicken-breast', 1, 'chicken'], ['egg', 2, 'eggs'], ['avocado', 0.5, 'avocado'], ['lentils', 0.5, 'beans'], ['cheese', 1, 'cheese'], ['brown-bread', 1, 'bread']] },
  { id: 'beansToast', slots: ['l'], photo: 'beans', needs: ['beans', 'bread'], parts: [['baked-beans', 1.5], ['brown-bread', 2], ['egg', 1, 'eggs']] },
  { id: 'tunaPotato', slots: ['l'], photo: 'potatoes', needs: ['potatoes', 'fish'], parts: [['potato', 1.5], ['tuna', 0.5], ['salad', 1, 'salad']] },
  { id: 'pastaVeg', slots: ['l', 'd'], photo: 'pastadish', needs: ['pasta', 'veg'], like: 'pastadish', parts: [['pasta', 1.5], ['veg', 1], ['cheese', 1, 'cheese']] },
  // Dinner (and some lunches)
  { id: 'chickenCurry', slots: ['d', 'l'], photo: 'curry', needs: ['chicken', 'rice'], like: 'curry', parts: [['chicken-breast', 1.5], ['rice', 1], ['veg', 1, 'veg']] },
  { id: 'pastaMince', slots: ['d', 'l'], photo: 'pastadish', needs: ['pasta', 'beef'], like: 'pastadish', parts: [['pasta', 1.5], ['mince', 1], ['tomato', 1, 'veg']] },
  { id: 'stewPap', slots: ['d'], photo: 'stew', needs: ['beef', 'pap'], like: 'stew', parts: [['beef-stew', 1], ['pap', 1], ['chakalaka', 0.5, 'veg']] },
  { id: 'stewRice', slots: ['d'], photo: 'stew', needs: ['beef', 'rice'], like: 'stew', parts: [['beef-stew', 1], ['rice', 1]] },
  { id: 'burger', slots: ['d', 'l'], photo: 'burger', needs: ['beef', 'bread'], like: 'burger', parts: [['burger', 1], ['salad', 1, 'salad'], ['potato', 1, 'potatoes']] },
  { id: 'stirFry', slots: ['d', 'l'], photo: 'stirfry', needs: ['chicken', 'veg'], like: 'stirfry', parts: [['chicken-breast', 1], ['veg', 1.5], ['rice', 1, 'rice']] },
  { id: 'pizza', slots: ['d'], photo: 'pizza', needs: [], like: 'pizza', parts: [['pizza', 2], ['salad', 1, 'salad']] },
  { id: 'fishVeg', slots: ['d'], photo: 'fish', needs: ['fish'], parts: [['fish', 1], ['potato', 1.5, 'potatoes'], ['veg', 1, 'veg']] },
  { id: 'steak', slots: ['d'], photo: 'beef', needs: ['beef', 'potatoes'], parts: [['steak', 0.75], ['potato', 1], ['veg', 1, 'veg']] },
  { id: 'chickenPap', slots: ['d'], photo: 'chicken', needs: ['chicken', 'pap'], parts: [['chicken', 1], ['pap', 1], ['chakalaka', 0.5, 'veg']] },
  { id: 'chickenRice', slots: ['d', 'l'], photo: 'plate', needs: ['chicken', 'rice'], parts: [['chicken-breast', 1.2], ['brown-rice', 1], ['broccoli', 1, 'veg']] },
  { id: 'chickenPotato', slots: ['d'], photo: 'chicken', needs: ['chicken', 'potatoes'], parts: [['chicken', 1], ['potato', 1.5], ['veg', 1, 'veg']] },
  { id: 'lentilCurry', slots: ['d', 'l'], photo: 'beans', needs: ['beans', 'rice'], parts: [['lentils', 1], ['rice', 1], ['veg', 1, 'veg']] },
  { id: 'eggFriedRice', slots: ['d', 'l'], photo: 'rice', needs: ['rice', 'eggs'], parts: [['rice', 1.5], ['egg', 2], ['veg', 1, 'veg']] },
  { id: 'chickenPasta', slots: ['d', 'l'], photo: 'pastadish', needs: ['pasta', 'chicken'], like: 'pastadish', parts: [['pasta', 1.5], ['chicken-breast', 1], ['tomato', 1, 'veg'], ['cheese', 1, 'cheese']] },
  { id: 'tunaPasta', slots: ['l', 'd'], photo: 'pasta', needs: ['pasta', 'fish'], like: 'pastadish', parts: [['pasta', 1.5], ['tuna', 0.75], ['tomato', 1, 'veg']] },
  { id: 'papEggs', slots: ['d', 'l', 'b'], photo: 'mielies', needs: ['pap', 'eggs'], parts: [['pap', 1], ['egg', 2], ['chakalaka', 0.5, 'veg']] },
  { id: 'omelette', slots: ['d', 'l'], photo: 'eggs', needs: ['eggs', 'veg'], parts: [['egg', 3], ['veg', 1], ['brown-bread', 1, 'bread']] },
  // Snacks
  { id: 'yoghurtFruit', slots: ['s'], photo: 'yoghurt', needs: ['dairy'], grow: true, parts: [['yoghurt', 1], ['strawberries', 0.5, 'fruit']] },
  { id: 'apple', slots: ['s'], photo: 'snack', needs: ['fruit'], parts: [['apple', 1]] },
  { id: 'banana', slots: ['s'], photo: 'fruit', needs: ['fruit'], parts: [['banana', 1]] },
  { id: 'peanuts', slots: ['s'], photo: 'nuts', needs: ['nuts'], grow: true, parts: [['peanuts', 1]] },
  { id: 'boiledEggs', slots: ['s'], photo: 'eggs', needs: ['eggs'], parts: [['egg', 2]] },
  { id: 'biltong', slots: ['s'], photo: 'beef', needs: ['beef'], grow: true, parts: [['biltong', 0.6]] },
  { id: 'fruitBowl', slots: ['s'], photo: 'fruit', needs: ['fruit'], grow: true, parts: [['banana', 1], ['apple', 1], ['strawberries', 0.5]] },
  { id: 'nutsBanana', slots: ['s'], photo: 'nuts', needs: ['nuts', 'fruit'], parts: [['peanuts', 0.7], ['banana', 1]] },
  { id: 'cheeseToast', slots: ['s'], photo: 'cheese', needs: ['cheese', 'bread'], parts: [['brown-bread', 1], ['cheese', 1]] },
  { id: 'avoSnack', slots: ['s'], photo: 'avocado', needs: ['avocado', 'bread'], parts: [['brown-bread', 1], ['avocado', 0.5]] },
  { id: 'cheeseApple', slots: ['s'], photo: 'cheese', needs: ['cheese', 'fruit'], parts: [['cheese', 1.5], ['apple', 1]] },
];

const MEAT = new Set(['chicken-breast', 'chicken', 'mince', 'steak', 'boerewors', 'biltong', 'beef-stew', 'burger', 'wrap', 'bacon']);
const PORK = new Set(['bacon', 'boerewors']);
const FISH = new Set(['fish', 'tuna']);
const DAIRY = new Set(['milk', 'yoghurt', 'cheese', 'pizza', 'pancake']);

function partAllowed(food: string, avoid: FoodAvoid[]) {
  if (avoid.includes('vegetarian') && (MEAT.has(food) || FISH.has(food))) return false;
  if ((avoid.includes('noPork') || avoid.includes('halal')) && PORK.has(food)) return false;
  if (avoid.includes('noFish') && FISH.has(food)) return false;
  if (avoid.includes('noDairy') && DAIRY.has(food)) return false;
  return true;
}

/** The foods of an idea this person gets (optional ones only when liked and allowed), or null if it doesn't fit. */
function partsFor(idea: Idea, a: MealAnswers, strict: boolean): Part[] | null {
  const likes = new Set(a.foods);
  if (strict && likes.size && !idea.needs.every(n => likes.has(n))) return null;
  // Ideas without a main food (pancakes, pizza) only when that meal was ticked.
  if (strict && !idea.needs.length && idea.like && !a.meals.includes(idea.like)) return null;
  const out: Part[] = [];
  for (const p of idea.parts) {
    const optional = !!p[2];
    if (!partAllowed(p[0], a.avoid)) {
      if (optional) continue;
      return null; // a main food they don't eat
    }
    if (optional && likes.size && !likes.has(p[2]!)) continue;
    out.push(p);
  }
  return out.length ? out : null;
}

const SLOTS: Record<EatPattern, { slot: Slot; share: number }[]> = {
  three: [{ slot: 'b', share: 0.25 }, { slot: 'l', share: 0.35 }, { slot: 'd', share: 0.4 }],
  snacks: [{ slot: 'b', share: 0.22 }, { slot: 'l', share: 0.26 }, { slot: 's', share: 0.12 }, { slot: 'd', share: 0.32 }, { slot: 's', share: 0.08 }],
  five: [{ slot: 'b', share: 0.2 }, { slot: 's', share: 0.15 }, { slot: 'l', share: 0.25 }, { slot: 's', share: 0.15 }, { slot: 'd', share: 0.25 }],
};
const MEAL_OF: Record<Slot, Meal> = { b: 'breakfast', l: 'lunch', d: 'dinner', s: 'snack' };

/** Ideas that fit a slot, best first: meals they ticked, then the rest that only use liked foods. */
/** A breakfast, lunch or dinner must be a real meal: at least this much at its normal size. */
const MEAL_LEAST = 250;
function normalKcal(parts: Part[]) {
  return parts.reduce((sum, [id, n]) => sum + ((commonById(id)?.kcal ?? 0) * (commonById(id)?.g ?? 100) * n) / 100, 0);
}

function pool(slot: Slot, a: MealAnswers, all = false): Idea[] {
  const ok = (i: Idea, strict: boolean) => {
    const parts = partsFor(i, a, strict);
    return !!parts && (slot === 's' || normalKcal(parts) >= MEAL_LEAST);
  };
  const fits = (strict: boolean) => IDEAS.filter(i => i.slots.includes(slot) && ok(i, strict));
  let list = fits(true);
  if (!list.length) list = fits(false); // very picky: fall back to anything they're allowed to eat
  const liked = list.filter(i => i.like && a.meals.includes(i.like));
  if (liked.length >= 2 && !all) return liked;
  return [...liked, ...list.filter(i => !liked.includes(i))];
}

// Foods that come in pieces, so a meal says "3 eggs", not "3.6 eggs": [smallest step, most in one meal].
const PIECES: Record<string, [step: number, most: number]> = {
  egg: [1, 4], 'brown-bread': [1, 4], banana: [1, 2], apple: [1, 1], pancake: [1, 4], wrap: [1, 2], burger: [1, 2],
  pizza: [1, 4], chicken: [1, 3], fish: [1, 2], yoghurt: [1, 2], avocado: [0.5, 1], potato: [0.5, 3], steak: [0.25, 1.5],
};
// The most of a food (g or ml) in one meal; anything not listed: 450.
const MOST_G: Record<string, number> = {
  pap: 600, oats: 500, 'beef-stew': 600, salad: 300, veg: 400, 'chicken-breast': 350, mince: 300, 'peanut-butter': 48,
  cheese: 80, milk: 400, tomato: 250, chakalaka: 250, biltong: 100, tuna: 240, broccoli: 300, strawberries: 300, peanuts: 60,
};
// How much breakfast, lunch and dinner may shrink or grow to fit the day (big eaters need big
// plates). Snacks always stay a normal snack: a banana is one banana.
const MAIN_MIN = 0.5;
const MAIN_MAX = 2.5;
// Up to this size meals grow first; only when snacks can't make up the rest do they grow more.
const MAIN_COMFY = 1.6;
/** The most a snack may be (kcal). */
const SNACK_MOST = 350;

const kcalOfItems = (items: PlanMeal['items']) => items.reduce((s, it) => s + ((commonById(it.food)?.kcal ?? 0) * it.g) / 100, 0);

/** A meal from an idea, sized as close to the target as its foods allow. */
function sized(idea: Idea, a: MealAnswers, slot: Slot, targetKcal: number, maxF = MAIN_MAX, hardMax = Infinity): PlanMeal {
  const parts = partsFor(idea, a, false) ?? [];
  const portion = (id: string) => commonById(id)?.g ?? 100;
  const per100 = (id: string) => commonById(id)?.kcal ?? 0;
  const snack = slot === 's';
  const baseKcal = parts.reduce((s, [id, n]) => s + (per100(id) * portion(id) * n) / 100, 0) || 1;
  // Snacks stay one normal portion; a few (no count in their name) may be a double for big eaters.
  const factor = snack
    ? idea.grow ? Math.min(2, Math.max(1, Math.min(SNACK_MOST, targetKcal) / baseKcal)) : 1
    : Math.min(maxF, Math.max(MAIN_MIN, targetKcal / baseKcal));
  // Pieces first (whole numbers, within limits)…
  const pieceItems = parts
    .filter(([id]) => PIECES[id])
    .map(([id, n]) => {
      const [step, most] = PIECES[id];
      const count = snack && factor === 1 ? n : Math.min(Math.max(most, n), Math.max(step, Math.round((n * factor) / step) * step));
      return { food: id, g: Math.round(count * portion(id)) };
    });
  // …then foods by weight make up the rest of the target.
  const gramParts = parts.filter(([id]) => !PIECES[id]);
  const gramBase = gramParts.reduce((s, [id, n]) => s + (per100(id) * portion(id) * n) / 100, 0);
  const left = targetKcal - kcalOfItems(pieceItems);
  const gf = !gramBase ? 1 : snack ? factor : Math.min(maxF * 1.2, Math.max(0.4, left / gramBase));
  const gramItems = gramParts.map(([id, n]) => {
    const most = Math.max(Math.min(MOST_G[id] ?? 450, portion(id) * n * maxF * 1.2), portion(id) * n);
    return { food: id, g: Math.min(most, Math.max(5, Math.round((portion(id) * n * gf) / 5) * 5)) };
  });
  // Whole pieces: one more or one less when that gets closer to the target (never past the limits).
  if (!snack) {
    const now = () => kcalOfItems([...pieceItems, ...gramItems]);
    const goal = Number.isFinite(targetKcal) ? targetKcal : hardMax;
    for (let guard = 0; guard < 12; guard++) {
      const before = now();
      let best: { it: { food: string; g: number }; g: number; score: number } | null = null;
      for (const it of pieceItems) {
        const [step, most] = PIECES[it.food];
        const stepG = step * portion(it.food);
        const n = parts.find(([id]) => id === it.food)?.[1] ?? 1;
        for (const g of [it.g - stepG, it.g + stepG]) {
          if (g < stepG - 0.5 || g > Math.max(most, n) * portion(it.food) + 0.5) continue;
          const after = before + (per100(it.food) * (g - it.g)) / 100;
          if (after > hardMax && !(before > hardMax && after < before)) continue;
          const score = before > hardMax ? -after : -Math.abs(after - goal);
          if (score > (before > hardMax ? -before : -Math.abs(before - goal)) && (!best || score > best.score)) best = { it, g: Math.round(g), score };
        }
      }
      if (!best) break;
      best.it.g = best.g;
    }
  }
  // Keep the order the idea lists its foods in.
  const items = parts.map(([id]) => [...pieceItems, ...gramItems].find(it => it.food === id)!);
  const protein = items.reduce((s, it) => s + ((commonById(it.food)?.protein ?? 0) * it.g) / 100, 0);
  return { idea: idea.id, slot: MEAL_OF[slot], items, kcal: Math.round(kcalOfItems(items)), protein: Math.round(protein) };
}

const ideaById = (id: string) => IDEAS.find(i => i.id === id);
const slotOf = (m: PlanMeal) => (Object.keys(MEAL_OF) as Slot[]).find(s => MEAL_OF[s] === m.slot)!;
const total = (meals: PlanMeal[]) => meals.reduce((s, m) => s + m.kcal, 0);
/** The smallest and biggest a meal can be. */
function sizeRange(idea: Idea, a: MealAnswers, slot: Slot, maxF = MAIN_MAX, hardMax = Infinity) {
  return [sized(idea, a, slot, 0).kcal, sized(idea, a, slot, Infinity, maxF, hardMax).kcal] as const;
}
/** No one meal takes over the day: at most half of it (or 1,100 kcal for small targets). */
const mealMost = (target: number) => Math.max(1100, target * 0.5);

/** True when a breakfast, lunch or dinner idea can be sized close to the target. */
function canReach(idea: Idea, a: MealAnswers, slot: Slot, target: number) {
  const [small, big] = sizeRange(idea, a, slot);
  return target >= small * 0.9 && target <= big * 1.05;
}

/**
 * Makes a day add up to the target: snacks stay as they are, and breakfast, lunch and dinner
 * share out the difference (the ones with the most room take the most). `fixed` meals (already
 * eaten) aren't changed.
 */
function fitDay(meals: PlanMeal[], a: MealAnswers, target: number, fixed: Set<number> = new Set(), maxF = MAIN_MAX): PlanMeal[] {
  let out = meals;
  for (let round = 0; round < 6; round++) {
    const diff = target - total(out);
    if (Math.abs(diff) <= target * 0.01) break;
    const movable = out
      .map((m, i) => ({ m, i, idea: ideaById(m.idea) }))
      .filter(x => x.m.slot !== 'snack' && !fixed.has(x.i) && x.idea)
      .map(x => {
        const [small, big] = sizeRange(x.idea!, a, slotOf(x.m), maxF, mealMost(target));
        const most = Math.min(big, mealMost(target));
        return { ...x, room: diff > 0 ? most - x.m.kcal : x.m.kcal - small };
      })
      .filter(x => x.room > 0);
    const room = movable.reduce((s, x) => s + x.room, 0);
    if (!room) break;
    const next = out.slice();
    // Each meal moves by its share, never past its own room.
    const move = Math.sign(diff) * Math.min(Math.abs(diff), room);
    for (const x of movable) next[x.i] = sized(x.idea!, a, slotOf(x.m), x.m.kcal + (move * x.room) / room, maxF, mealMost(target));
    const changed = next.some((m, i) => m.kcal !== out[i].kcal);
    out = next;
    if (!changed) break; // meals can't grow or shrink any more
  }
  return out;
}

/**
 * Evens out what fitting meals can't: adds snacks when the day is short (before dinner; unless they
 * only want 3 meals, then only as a last resort), and drops the biggest snack when it's over (a
 * low target). `fixed` meals (already eaten) never change or move, so "I ate it" ticks stay on
 * the right meal: snacks only go in, or come out, after the last eaten meal.
 */
function evenOut(meals: PlanMeal[], a: MealAnswers, target: number, start: number, fixed: Set<number> = new Set()): PlanMeal[] {
  const lastFixed = fixed.size ? Math.max(...fixed) : -1;
  let out = fitDay(meals, a, target, fixed, MAIN_COMFY);
  let added = 0;
  const addSnack = (): boolean => {
    const used = new Set(out.map(m => m.idea));
    const list = pool('s', a).filter(i => !used.has(i.id));
    if (!list.length) return false;
    const snack = sized(list[(start + added) % list.length], a, 's', target - total(out));
    const dinner = out.findIndex(m => m.slot === 'dinner');
    const where = Math.max(lastFixed + 1, dinner < 0 ? out.length : dinner);
    out = [...out.slice(0, where), snack, ...out.slice(where)];
    added++;
    return true;
  };
  // Short: snacks first (unless they only want 3 meals), then bigger plates.
  while (a.pattern !== 'three' && added < 3 && target - total(out) > target * 0.03 && addSnack()) out = fitDay(out, a, target, fixed, MAIN_COMFY);
  out = fitDay(out, a, target, fixed);
  // Still short with plates as big as is sensible (a very big target, or few foods): a snack after all.
  while (added < 5 && target - total(out) > target * 0.04 && addSnack()) out = fitDay(out, a, target, fixed);
  // Over (a low target): drop the biggest snack.
  while (total(out) - target > target * 0.03) {
    const snacks = out.map((m, i) => ({ m, i })).filter(x => x.m.slot === 'snack' && x.i > lastFixed);
    if (!snacks.length || out.length <= 2) break;
    const biggest = snacks.reduce((x, y) => (y.m.kcal > x.m.kcal ? y : x));
    out = fitDay(out.filter((_, i) => i !== biggest.i), a, target, fixed);
  }
  return out;
}

export function buildMealPlan(a: MealAnswers, kcalTarget: number): MealPlan {
  const slots = SLOTS[a.pattern];
  const days: PlanMeal[][] = [];
  for (let d = 0; d < 7; d++) {
    const used = new Set<string>();
    // The next idea in line that isn't used yet today, preferring one that can be sized to the target.
    const pick = (slot: Slot, pos: number, target: number) => {
      const list = pool(slot, a);
      if (!list.length) return null;
      const start = (d + pos * 3) % list.length;
      const order = list.map((_, j) => list[(start + j) % list.length]).filter(i => !used.has(i.id));
      // None of their ticked meals can be that big (or small)? Then another meal made from foods they like.
      const others = slot === 's' ? [] : pool(slot, a, true).filter(i => !used.has(i.id) && !list.includes(i));
      const idea = (slot !== 's' && (order.find(i => canReach(i, a, slot, target)) || others.find(i => canReach(i, a, slot, target)))) || order[0];
      if (!idea) return null;
      used.add(idea.id);
      return idea;
    };
    // Choose for the meal with the fewest options first (so lunch doesn't take dinner's only idea),
    // then put them back in eating order.
    const chosen: (PlanMeal | null)[] = slots.map(() => null);
    const order = slots.map((x, pos) => ({ ...x, pos })).sort((x, y) => pool(x.slot, a).length - pool(y.slot, a).length);
    for (const { slot, share, pos } of order) {
      let idea = pick(slot, pos, kcalTarget * share);
      // Nothing new left for this meal: have one of today's ideas again rather than skip a meal.
      if (!idea && slot !== 's') idea = pool(slot, a)[(d + pos) % Math.max(1, pool(slot, a).length)] ?? null;
      if (idea) chosen[pos] = sized(idea, a, slot, kcalTarget * share);
    }
    const meals = chosen.filter((m): m is PlanMeal => !!m);
    days.push(evenOut(meals, a, kcalTarget, d));
  }
  return { kcal: kcalTarget, answers: a, days, updatedAt: Date.now() };
}

/**
 * Another idea for the same meal: the next one in line that keeps the day adding up (meals
 * already eaten stay as they are). Null when nothing else fits.
 */
export function swapMeal(plan: MealPlan, day: number, index: number, eaten: Set<number> = new Set()): PlanMeal[] | null {
  const meals = plan.days[day];
  const current = meals?.[index];
  if (!current) return null;
  const slot = slotOf(current);
  const others = new Set(meals.filter((_, i) => i !== index).map(m => m.idea));
  const list = pool(slot, plan.answers).filter(i => !others.has(i.id));
  if (list.length < 2) return null;
  const at = list.findIndex(i => i.id === current.idea);
  const order = list.map((_, j) => list[(at + 1 + j) % list.length]).filter(i => i.id !== current.idea);
  const off = (day: PlanMeal[]) => Math.abs(total(day) - plan.kcal) / plan.kcal;
  let best: PlanMeal[] | null = null;
  for (const idea of order) {
    const swapped = meals.slice();
    swapped[index] = sized(idea, plan.answers, slot, current.kcal);
    const day2 = evenOut(swapped, plan.answers, plan.kcal, day + index, eaten);
    if (off(day2) <= 0.05) return day2;
    if (!best || off(day2) < off(best)) best = day2;
  }
  // Nothing keeps the day close: only swap when it's no worse than it was (or within 10%).
  return best && off(best) <= Math.max(0.1, off(meals) + 0.02) ? best : null;
}

/** What's in a meal, short: "3 × Egg · 2 × Brown bread or toast · 150 g Rice". */
export function mealItemsText(m: PlanMeal): string {
  return m.items
    .map(it => {
      const f = commonById(it.food);
      if (!f) return null;
      if (PIECES[it.food]) {
        const n = Math.round((it.g / f.g) * 4) / 4;
        return `${n} × ${f.name}`;
      }
      return `${it.g} ${f.unit} ${f.name}`;
    })
    .filter(Boolean)
    .join(' · ');
}

export const ideaPhoto = (id: string): PlanPhoto => IDEAS.find(i => i.id === id)?.photo ?? 'plate';

/** The foods to add to the diary when someone taps "I ate it". */
export function mealToFoods(m: PlanMeal, tag: string): Omit<FoodItem, 'id' | 'time'>[] {
  const out: Omit<FoodItem, 'id' | 'time'>[] = [];
  for (const it of m.items) {
    const f = commonById(it.food);
    if (!f) continue;
    out.push({ ...commonToFood(f, it.g / f.g), meal: m.slot, planMeal: tag });
  }
  return out;
}

export const dayTotals = (meals: PlanMeal[]) => ({
  kcal: meals.reduce((s, m) => s + m.kcal, 0),
  protein: meals.reduce((s, m) => s + m.protein, 0),
});

// What the questions show, in order (with their photos).
export const FOOD_LIKES: { v: FoodLike; photo: PlanPhoto }[] = [
  { v: 'chicken', photo: 'chicken' }, { v: 'beef', photo: 'beef' }, { v: 'fish', photo: 'fish' },
  { v: 'eggs', photo: 'eggs' }, { v: 'rice', photo: 'rice' }, { v: 'pap', photo: 'mielies' },
  { v: 'potatoes', photo: 'potatoes' }, { v: 'bread', photo: 'bread' }, { v: 'pasta', photo: 'pasta' },
  { v: 'beans', photo: 'beans' }, { v: 'veg', photo: 'veg' }, { v: 'salad', photo: 'salad' },
  { v: 'fruit', photo: 'fruit' }, { v: 'dairy', photo: 'yoghurt' }, { v: 'cheese', photo: 'cheese' },
  { v: 'nuts', photo: 'nuts' }, { v: 'oats', photo: 'oats' }, { v: 'avocado', photo: 'avocado' },
];
export const MEAL_LIKES: { v: MealLike; photo: PlanPhoto }[] = [
  { v: 'oatsfruit', photo: 'oatsfruit' }, { v: 'eggtoast', photo: 'eggtoast' }, { v: 'pancakes', photo: 'pancakes' },
  { v: 'curry', photo: 'curry' }, { v: 'wrap', photo: 'wrap' }, { v: 'sandwich', photo: 'sandwich' },
  { v: 'pastadish', photo: 'pastadish' }, { v: 'stew', photo: 'stew' }, { v: 'bigsalad', photo: 'bigsalad' },
  { v: 'burger', photo: 'burger' }, { v: 'stirfry', photo: 'stirfry' }, { v: 'pizza', photo: 'pizza' },
];
export const IDEA_IDS = IDEAS.map(i => i.id);
