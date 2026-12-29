// Makes a 7-day meal plan from the Plans questions: the foods and meals someone likes, what they
// don't eat, and how they like to eat. Every day adds up to the food target from their plan
// (the number on the welcome graph). Meals are built from FitLog's everyday foods, so
// "I ate it" can add them to the food diary with real numbers.
import { commonById, commonToFood, SOUTHERN_AFRICA } from '@/food/common';
import type { EatPattern, FoodAvoid, FoodItem, FoodLike, Meal, MealAnswers, MealLike, MealPlan, Per100, MealItem, MyMeal, PlanMeal } from '@/store/types';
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
  elsewhere?: boolean; // only outside southern Africa (there they get the local version, e.g. biltong instead of jerky)
  optIn?: boolean; // only ever when everything in `needs` was ticked, even for very picky eaters (protein shakes)
  notWith?: [like: FoodLike, food: string]; // left out when they like this and can have this food (the water shake when milk is an option)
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
  // Blended: a scoop of protein powder, a banana, dry oats, milk (or water) and peanut butter. s8120 = rolled oats, uncooked.
  { id: 'shakeBreakfast', slots: ['b'], photo: 'shake', needs: ['shake', 'fruit'], optIn: true, parts: [['shake', 1], ['banana', 1], ['s8120', 1, 'oats'], ['milk', 1, 'dairy'], ['peanut-butter', 1, 'nuts']] },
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
  { id: 'jerky', slots: ['s'], photo: 'beef', needs: ['beef'], grow: true, elsewhere: true, parts: [['jerky', 1]] },
  { id: 'fruitBowl', slots: ['s'], photo: 'fruit', needs: ['fruit'], grow: true, parts: [['banana', 1], ['apple', 1], ['strawberries', 0.5]] },
  { id: 'nutsBanana', slots: ['s'], photo: 'nuts', needs: ['nuts', 'fruit'], parts: [['peanuts', 0.7], ['banana', 1]] },
  { id: 'cheeseToast', slots: ['s'], photo: 'cheese', needs: ['cheese', 'bread'], parts: [['brown-bread', 1], ['cheese', 1]] },
  { id: 'avoSnack', slots: ['s'], photo: 'avocado', needs: ['avocado', 'bread'], parts: [['brown-bread', 1], ['avocado', 0.5]] },
  { id: 'cheeseApple', slots: ['s'], photo: 'cheese', needs: ['cheese', 'fruit'], parts: [['cheese', 1.5], ['apple', 1]] },
  // A scoop of protein powder shaken with a glass of milk, or with water when milk isn't an option.
  { id: 'shakeMilk', slots: ['s'], photo: 'shake', needs: ['shake', 'dairy'], optIn: true, parts: [['shake', 1], ['milk', 1]] },
  { id: 'shakeWater', slots: ['s'], photo: 'shake', needs: ['shake'], optIn: true, notWith: ['dairy', 'milk'], parts: [['shake', 1]] },
];

const MEAT = new Set(['chicken-breast', 'chicken', 'mince', 'steak', 'boerewors', 'biltong', 'jerky', 'beef-stew', 'burger', 'wrap', 'bacon']);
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

/** Does this person live where the southern African foods (pap, biltong...) are everyday food? Plans made before
 *  the app knew the country count as yes, so they stay as they were. */
const localEater = (a: MealAnswers) => !a.region || SOUTHERN_AFRICA.has(a.region);

/** The foods of an idea this person gets (optional ones only when liked and allowed), or null if it doesn't fit. */
function partsFor(idea: Idea, a: MealAnswers, strict: boolean): Part[] | null {
  if (idea.elsewhere && localEater(a)) return null;
  const likes = new Set(a.foods);
  if (idea.optIn && !idea.needs.every(n => likes.has(n))) return null;
  if (idea.notWith && likes.has(idea.notWith[0]) && partAllowed(idea.notWith[1], a.avoid)) return null;
  if (strict && likes.size && !idea.needs.every(n => likes.has(n))) return null;
  // Ideas without a main food (pancakes, pizza) only when that meal was ticked.
  if (strict && !idea.needs.length && idea.like && !a.meals.includes(idea.like)) return null;
  const out: Part[] = [];
  for (const p of idea.parts) {
    const optional = !!p[2];
    if (!partAllowed(p[0], a.avoid) || (commonById(p[0])?.local && !localEater(a))) {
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
  pizza: [1, 4], chicken: [1, 3], fish: [1, 2], yoghurt: [1, 2], avocado: [0.5, 1], potato: [0.5, 3], steak: [0.25, 1.5], shake: [1, 2],
  // Not in any ready-made meal, but counted in pieces when someone adds them in the meal editor.
  toast: [1, 4], orange: [1, 2], rusk: [1, 3], muffin: [1, 2], vetkoek: [1, 2], sandwich: [1, 2], 'protein-bar': [1, 2], biscuit: [1, 4], chocolate: [0.5, 2],
  bagel: [1, 2], croissant: [1, 2], 'english-muffin': [1, 2], waffle: [1, 3], 'hash-browns': [1, 3], 'hot-dog': [1, 2], taco: [1, 3], burrito: [1, 2],
  kiwi: [1, 3], plum: [1, 3], apricot: [1, 4], figs: [1, 4], guava: [1, 3], donut: [1, 2], pita: [1, 2], tortilla: [1, 3], naan: [1, 2], roti: [1, 3],
  drumstick: [1, 4], thigh: [1, 3], 'fried-chicken': [1, 3], 'pork-chop': [1, 2], 'lamb-chop': [1, 3], viennas: [1, 4], 'meat-pie': [1, 1],
  salmon: [1, 2], roll: [1, 3], mielie: [1, 2], pear: [1, 1], peach: [1, 2], naartjie: [1, 3],
};
// Pieces said with a word instead of "×": "1 scoop Protein shake", not "1 × Protein shake".
const PIECE_WORD: Record<string, [one: string, more: string]> = { shake: ['scoop', 'scoops'] };
// The most of a food (g or ml) in one meal; anything not listed: 450.
const MOST_G: Record<string, number> = {
  pap: 600, oats: 500, 'beef-stew': 600, salad: 300, veg: 400, 'chicken-breast': 350, mince: 300, 'peanut-butter': 48,
  cheese: 80, milk: 400, tomato: 250, chakalaka: 250, biltong: 100, tuna: 240, broccoli: 300, strawberries: 300, peanuts: 60,
  s8120: 80, // dry oats in a shake
};
// How much breakfast, lunch and dinner may shrink or grow to fit the day (big eaters need big
// plates). Snacks always stay a normal snack: a banana is one banana.
const MAIN_MIN = 0.5;
const MAIN_MAX = 2.5;
// Up to this size meals grow first; only when snacks can't make up the rest do they grow more.
const MAIN_COMFY = 1.6;
/** The most a snack may be (kcal). */
const SNACK_MOST = 350;

const kcalOfItems = (items: MealItem[]) => mealNums(items).kcal;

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
  return withTotals({ idea: idea.id, slot: MEAL_OF[slot], items, kcal: 0, protein: 0 });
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
      .filter(x => x.m.slot !== 'snack' && !x.m.custom && !fixed.has(x.i) && x.idea)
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
  const addSnack = (again = false): boolean => {
    const times = (id: string) => out.filter(m => m.idea === id).length;
    let list = pool('s', a).filter(i => !times(i.id));
    // Hardly any snacks to pick from (very few foods ticked): one of them again rather than a day that
    // comes up short, but never three times. Never foods they didn't tick (they may not eat them).
    if (!list.length && again) list = pool('s', a).filter(i => times(i.id) < 2);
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
  while (added < 5 && target - total(out) > target * 0.04 && addSnack(true)) out = fitDay(out, a, target, fixed);
  // Over (a low target): drop the biggest snack.
  while (total(out) - target > target * 0.03) {
    const snacks = out.map((m, i) => ({ m, i })).filter(x => x.m.slot === 'snack' && !x.m.custom && x.i > lastFixed);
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
      if (!it.own && !commonById(it.food)) return null;
      const { name, unit } = itemInfo(it);
      return unit === 'g' || unit === 'ml' || (unit === 'piece' && PIECE_WORD[it.food]) ? `${itemAmount(it)} ${name}` : `${itemAmount(it)} × ${name}`;
    })
    .filter(Boolean)
    .join(' · ');
}

export const ideaPhoto = (id: string): PlanPhoto => IDEAS.find(i => i.id === id)?.photo ?? 'plate';

/** The foods to add to the diary when someone taps "I ate it". */
export function mealToFoods(m: PlanMeal, tag: string): Omit<FoodItem, 'id' | 'time'>[] {
  const out: Omit<FoodItem, 'id' | 'time'>[] = [];
  for (const it of m.items) {
    if (it.own) {
      const { name, unit, nums } = itemInfo(it);
      const counted = unit !== 'g' && unit !== 'ml';
      out.push({
        name,
        kcal: Math.round(nums.kcal),
        protein: Math.round(nums.protein * 10) / 10,
        carbs: Math.round(nums.carbs * 10) / 10,
        fat: Math.round(nums.fat * 10) / 10,
        ...(counted ? {} : { amount: Math.round(it.g), unit: unit as 'g' | 'ml', per100: it.own.per100 }),
        meal: m.slot,
        planMeal: tag,
      });
      continue;
    }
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
  { v: 'shake', photo: 'shake' },
];
export const MEAL_LIKES: { v: MealLike; photo: PlanPhoto }[] = [
  { v: 'oatsfruit', photo: 'oatsfruit' }, { v: 'eggtoast', photo: 'eggtoast' }, { v: 'pancakes', photo: 'pancakes' },
  { v: 'curry', photo: 'curry' }, { v: 'wrap', photo: 'wrap' }, { v: 'sandwich', photo: 'sandwich' },
  { v: 'pastadish', photo: 'pastadish' }, { v: 'stew', photo: 'stew' }, { v: 'bigsalad', photo: 'bigsalad' },
  { v: 'burger', photo: 'burger' }, { v: 'stirfry', photo: 'stirfry' }, { v: 'pizza', photo: 'pizza' },
];
export const IDEA_IDS = IDEAS.map(i => i.id);

// ---------- The meal editor: change any meal to exactly what you want ----------

export interface Nums {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}
const nums = (p?: Per100 | null, times = 1): Nums => ({
  kcal: (p?.kcal ?? 0) * times,
  protein: (p?.protein ?? 0) * times,
  carbs: (p?.carbs ?? 0) * times,
  fat: (p?.fat ?? 0) * times,
});

/** The name, unit ('portion' for foods counted in portions) and numbers of one food in a plan meal. */
export function itemInfo(it: MealItem): { name: string; unit: 'g' | 'ml' | 'portion' | 'piece'; nums: Nums } {
  if (it.own) {
    if (it.own.each) return { name: it.own.name, unit: 'portion', nums: nums(it.own.each, it.g) };
    return { name: it.own.name, unit: it.own.unit ?? 'g', nums: nums(it.own.per100, it.g / 100) };
  }
  const f = commonById(it.food);
  if (!f) return { name: it.food, unit: 'g', nums: nums() };
  return { name: f.name, unit: PIECES[it.food] ? 'piece' : f.unit, nums: nums(f, it.g / 100) };
}

/** Everything in a meal added up. */
export function mealNums(items: MealItem[]): Nums {
  return items.reduce<Nums>((s, it) => {
    const n = itemInfo(it).nums;
    return { kcal: s.kcal + n.kcal, protein: s.protein + n.protein, carbs: s.carbs + n.carbs, fat: s.fat + n.fat };
  }, nums());
}

/** The meal with its totals worked out again from its foods. Added up from the foods exactly as they go into
 *  the food diary (each one rounded on its own), so the plan and "Calories eaten" always show the same number. */
export function withTotals(m: PlanMeal): PlanMeal {
  const foods = mealToFoods(m, '');
  const add = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => Math.round(foods.reduce((s, f) => s + (f[k] ?? 0), 0));
  return { ...m, kcal: add('kcal'), protein: add('protein'), carbs: add('carbs'), fat: add('fat') };
}

const FRACTION: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
/** "3", "1½", "¼" */
export function countText(n: number): string {
  const q = Math.round(n * 4) / 4;
  const whole = Math.floor(q);
  const part = FRACTION[q - whole] ?? '';
  return whole || !part ? `${whole}${part}` : part;
}

/** How much of a food, short: "3" (eggs), "1 scoop" (protein powder), "155 g", "250 ml", "1½" (portions). */
export function itemAmount(it: MealItem): string {
  const { unit } = itemInfo(it);
  if (unit === 'portion') return countText(it.g);
  if (unit === 'piece') {
    const n = it.g / (commonById(it.food)?.g ?? 100);
    const word = PIECE_WORD[it.food];
    return word ? `${countText(n)} ${n > 1 ? word[1] : word[0]}` : countText(n);
  }
  return `${Math.round(it.g)} ${unit}`;
}

/** How much one tap of − or + changes a food by (grams or ml; portions for foods counted in portions). */
export function itemStep(it: MealItem): number {
  if (it.own) return it.own.each ? 0.5 : 10;
  const f = commonById(it.food);
  if (!f) return 10;
  if (PIECES[it.food]) return PIECES[it.food][0] * f.g;
  return f.g >= 100 ? 25 : f.g >= 30 ? 10 : 5;
}

/** One step more (+1) or less (−1). Never less than one step, never a silly amount. */
export function stepItem(it: MealItem, dir: 1 | -1): MealItem {
  const step = itemStep(it);
  // To the next round amount up or down: 165 g of rice goes to 175 g or 150 g.
  const g = dir > 0 ? Math.ceil((it.g + 0.01) / step) * step : Math.floor((it.g - 0.01) / step) * step;
  return { ...it, g: Math.round(Math.min(step * 40, Math.max(step, g)) * 100) / 100 };
}

/** A food as it goes into a meal when it's added: one normal portion (or one piece). */
export function newItem(food: string): MealItem | null {
  const f = commonById(food);
  if (!f) return null;
  return { food, g: PIECES[food] ? PIECES[food][0] * f.g : f.g };
}

/** Adds a food to a meal's foods: more of it when it's already there. */
export function addItem(items: MealItem[], add: MealItem): MealItem[] {
  const same = items.findIndex(it => (add.own ? it.own?.name === add.own.name && !!it.own.each === !!add.own.each : !it.own && it.food === add.food));
  if (same < 0) return [...items, add];
  return items.map((it, i) => (i === same ? { ...it, g: it.g + add.g } : it));
}

/**
 * A meal they saved (Add food > My meals) as a meal in the plan: its name, and its foods in the amounts they
 * saved. Foods with numbers per 100 g keep them (so − and + work in grams); foods typed in by hand count as
 * one portion. It's theirs, so the app never resizes it.
 */
export function fromMyMeal(m: Pick<MyMeal, 'name' | 'items'>, slot: Meal): PlanMeal {
  const items: MealItem[] = m.items.map(p => {
    const name = p.brand ? `${p.name} (${p.brand})` : p.name;
    if (p.per100?.kcal && p.amount) return { food: 'own', g: p.amount, own: { name, unit: p.unit ?? 'g', per100: p.per100 } };
    return { food: 'own', g: 1, own: { name, each: { kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat } } };
  });
  return withTotals({ idea: 'own', name: m.name, slot, items, kcal: 0, protein: 0, carbs: 0, fat: 0, custom: true });
}

/** True when what they typed is in the meal's name or in one of its foods ("chicken", "rice"). */
export function mealMatches(m: PlanMeal, name: string, term: string): boolean {
  const q = term.trim().toLowerCase();
  if (!q) return true;
  return [name, ...m.items.map(it => itemInfo(it).name)].some(s => s.toLowerCase().includes(q));
}

const LETTER: Record<Meal, Slot> = { breakfast: 'b', lunch: 'l', dinner: 'd', snack: 's' };

/** Ready-made meals for a slot: ones made from foods they like first, then everything else they eat. */
export function ideasFor(plan: MealPlan, slot: Meal): string[] {
  const letter = LETTER[slot];
  const liked = pool(letter, plan.answers, true);
  const rest = IDEAS.filter(i => i.slots.includes(letter) && !liked.includes(i) && partsFor(i, plan.answers, false));
  return [...liked, ...rest].map(i => i.id);
}

/** A ready-made meal sized to about `kcal`. */
export function sizeIdea(plan: MealPlan, ideaId: string, slot: Meal, kcal: number): PlanMeal | null {
  const idea = ideaById(ideaId);
  return idea ? sized(idea, plan.answers, LETTER[slot], kcal, MAIN_MAX, mealMost(plan.kcal)) : null;
}

/** How big meal `index` should be so the day reaches the goal (within normal sizes for that meal). */
export function kcalForMeal(meals: PlanMeal[], index: number, goal: number): number {
  const rest = meals.reduce((s, m, i) => s + (i === index ? 0 : m.kcal), 0);
  const want = goal - rest;
  return meals[index]?.slot === 'snack' ? Math.min(SNACK_MOST, Math.max(100, want)) : Math.min(mealMost(goal), Math.max(MEAL_LEAST, want));
}

/**
 * Resizes the other ready-made meals so the day reaches the goal (and, when that isn't enough, drops or
 * adds a snack later in the day). Meals in `keep` (eaten, or the one being changed) and meals changed
 * by hand stay exactly as they are, and snacks only come or go after the last of them, so "I ate it"
 * ticks stay on the right meal.
 */
export function fitOtherMeals(plan: MealPlan, meals: PlanMeal[], keep: Set<number>): PlanMeal[] {
  const fixed = new Set(keep);
  meals.forEach((m, i) => m.custom && fixed.add(i));
  return evenOut(meals, plan.answers, plan.kcal, 0, fixed);
}

/** What's off about a day (or one meal in it). An empty list means the day looks fine. */
export type DayCheck =
  | { kind: 'over' | 'under'; kcal: number }
  | { kind: 'protein'; have: number; goal: number }
  | { kind: 'bigMeal' | 'smallMeal' | 'bigSnack'; kcal: number; slot: Meal };

/** Over or under by more than this share of the goal gets a warning. */
export const DAY_OFF = 0.1;
/** Less protein than this share of the goal gets a warning. */
export const PROTEIN_LOW = 0.8;

export function dayChecks(meals: PlanMeal[], goal: number, proteinGoal: number, mealIndex?: number): DayCheck[] {
  const { kcal, protein } = dayTotals(meals);
  const out: DayCheck[] = [];
  if (goal > 0 && kcal > goal * (1 + DAY_OFF)) out.push({ kind: 'over', kcal: kcal - goal });
  else if (goal > 0 && kcal < goal * (1 - DAY_OFF)) out.push({ kind: 'under', kcal: goal - kcal });
  if (proteinGoal > 0 && protein < proteinGoal * PROTEIN_LOW) out.push({ kind: 'protein', have: protein, goal: proteinGoal });
  const m = mealIndex === undefined ? undefined : meals[mealIndex];
  if (m && m.slot !== 'snack' && m.kcal > mealMost(goal)) out.push({ kind: 'bigMeal', kcal: m.kcal, slot: m.slot });
  if (m && m.slot !== 'snack' && m.items.length && m.kcal < 200) out.push({ kind: 'smallMeal', kcal: m.kcal, slot: m.slot });
  if (m && m.slot === 'snack' && m.kcal > SNACK_MOST + 100) out.push({ kind: 'bigSnack', kcal: m.kcal, slot: m.slot });
  return out;
}

/** A new plan for a new food goal that keeps the meals someone changed by hand (the rest fit around them). */
export function rebuildMealPlan(old: MealPlan, kcal: number): MealPlan {
  // Meals someone made themselves stay exactly as they are; only the goal they're checked against changes.
  if (old.own) return { ...old, kcal, updatedAt: Date.now() };
  const fresh = buildMealPlan(old.answers, kcal);
  fresh.days = fresh.days.map((day, d) => {
    const mine = new Set<number>();
    const out = day.slice();
    old.days[d]?.forEach((m, i) => {
      if (m.custom && out[i]?.slot === m.slot) {
        out[i] = m;
        mine.add(i);
      }
    });
    return mine.size ? fitDay(out, old.answers, kcal, mine) : out;
  });
  return fresh;
}

// ---------- "Make my own meals": a whole week made by hand ----------

const MAIN_ORDER: Meal[] = ['breakfast', 'lunch', 'dinner'];

/** The meal the "Add a meal" button suggests: the first of breakfast, lunch and dinner the day doesn't have yet, otherwise a snack. */
export const nextMealSlot = (meals: PlanMeal[]): Meal => MAIN_ORDER.find(s => !meals.some(m => m.slot === s)) ?? 'snack';

/** Puts a meal in its place in the day: breakfast, lunch and dinner in that order, with the snacks between
 *  two of them shared out (a morning snack, then lunch, then an afternoon snack). A snack goes where
 *  `snackAt` says, or at the end. */
function placeMeal(meals: PlanMeal[], meal: PlanMeal, snackAt = meals.length): PlanMeal[] {
  const rank = (s: Meal) => MAIN_ORDER.indexOf(s);
  let at = snackAt;
  if (meal.slot !== 'snack') {
    // Between the last main meal that comes before it (or the same meal) and the first that comes after.
    let hi = meals.findIndex(m => m.slot !== 'snack' && rank(m.slot) > rank(meal.slot));
    if (hi < 0) hi = meals.length;
    let lo = -1;
    for (let i = 0; i < hi; i++) if (meals[i].slot !== 'snack') lo = i;
    at = meal.slot === 'breakfast' && lo < 0 ? 0 : lo + 1 + Math.floor((hi - lo - 1) / 2);
  }
  return [...meals.slice(0, at), meal, ...meals.slice(at)];
}

/** A new empty meal for a day, in the right place in the day. Without a choice it's the meal the day
 *  is missing (breakfast, lunch, dinner), otherwise a snack at the end. */
export function addOwnMeal(meals: PlanMeal[], slot: Meal = nextMealSlot(meals)): PlanMeal[] {
  return placeMeal(meals, { idea: 'own', slot, items: [], kcal: 0, protein: 0, carbs: 0, fat: 0, custom: true });
}

/** Makes meal `index` a different meal (a snack becomes lunch...): same foods, moved to its place in the day. */
export function setMealSlot(meals: PlanMeal[], index: number, slot: Meal): PlanMeal[] {
  const m = meals[index];
  if (!m || m.slot === slot) return meals;
  const rest = meals.filter((_, i) => i !== index);
  return placeMeal(rest, { ...m, slot, custom: true }, index);
}

/** The week someone made, as their meal plan: empty meals left out, every meal "their way" so the app never resizes it. */
export function ownMealPlan(days: PlanMeal[][], kcal: number, answers: MealAnswers): MealPlan {
  return {
    kcal,
    answers,
    own: true,
    updatedAt: Date.now(),
    days: Array.from({ length: 7 }, (_, d) => (days[d] ?? []).filter(m => m.items.length).map(m => withTotals({ ...m, custom: true }))),
  };
}
