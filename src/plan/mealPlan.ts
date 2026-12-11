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
  { id: 'softPap', slots: ['b'], photo: 'mielies', needs: ['pap'], parts: [['pap', 1], ['milk', 0.5, 'dairy'], ['banana', 1, 'fruit']] },
  // Lunch (and some dinners)
  { id: 'chickenWrap', slots: ['l'], photo: 'wrap', needs: ['chicken'], like: 'wrap', parts: [['wrap', 1], ['salad', 1, 'salad']] },
  { id: 'chickenSandwich', slots: ['l'], photo: 'sandwich', needs: ['bread', 'chicken'], like: 'sandwich', parts: [['brown-bread', 2], ['chicken-breast', 0.7], ['tomato', 0.5, 'veg']] },
  { id: 'tunaSandwich', slots: ['l'], photo: 'sandwich', needs: ['bread', 'fish'], like: 'sandwich', parts: [['brown-bread', 2], ['tuna', 0.5], ['tomato', 0.5, 'veg']] },
  { id: 'cheeseSandwich', slots: ['l'], photo: 'sandwich', needs: ['bread', 'cheese'], like: 'sandwich', parts: [['brown-bread', 2], ['cheese', 2], ['tomato', 1, 'veg']] },
  { id: 'bigSalad', slots: ['l', 'd'], photo: 'bigsalad', needs: ['salad'], like: 'bigsalad', parts: [['salad', 1.5], ['chicken-breast', 1, 'chicken'], ['egg', 2, 'eggs'], ['avocado', 0.5, 'avocado'], ['lentils', 0.5, 'beans']] },
  { id: 'beansToast', slots: ['l'], photo: 'beans', needs: ['beans', 'bread'], parts: [['baked-beans', 1.5], ['brown-bread', 2], ['egg', 1, 'eggs']] },
  { id: 'tunaPotato', slots: ['l'], photo: 'potatoes', needs: ['potatoes', 'fish'], parts: [['potato', 1.5], ['tuna', 0.5], ['salad', 1, 'salad']] },
  { id: 'pastaVeg', slots: ['l', 'd'], photo: 'pastadish', needs: ['pasta', 'veg'], like: 'pastadish', parts: [['pasta', 1.5], ['veg', 1], ['cheese', 1, 'cheese']] },
  // Dinner (and some lunches)
  { id: 'chickenCurry', slots: ['d', 'l'], photo: 'curry', needs: ['chicken', 'rice'], like: 'curry', parts: [['chicken-breast', 1.5], ['rice', 1], ['veg', 1, 'veg']] },
  { id: 'pastaMince', slots: ['d', 'l'], photo: 'pastadish', needs: ['pasta', 'beef'], like: 'pastadish', parts: [['pasta', 1.5], ['mince', 1], ['tomato', 1, 'veg']] },
  { id: 'stewPap', slots: ['d'], photo: 'stew', needs: ['beef', 'pap'], like: 'stew', parts: [['beef-stew', 1], ['pap', 1], ['chakalaka', 0.5, 'veg']] },
  { id: 'stewRice', slots: ['d'], photo: 'stew', needs: ['beef', 'rice'], like: 'stew', parts: [['beef-stew', 1], ['rice', 1]] },
  { id: 'burger', slots: ['d', 'l'], photo: 'burger', needs: ['beef', 'bread'], like: 'burger', parts: [['burger', 1], ['salad', 1, 'salad']] },
  { id: 'stirFry', slots: ['d', 'l'], photo: 'stirfry', needs: ['chicken', 'veg'], like: 'stirfry', parts: [['chicken-breast', 1], ['veg', 1.5], ['rice', 1, 'rice']] },
  { id: 'pizza', slots: ['d'], photo: 'pizza', needs: [], like: 'pizza', parts: [['pizza', 2], ['salad', 1, 'salad']] },
  { id: 'fishVeg', slots: ['d'], photo: 'fish', needs: ['fish'], parts: [['fish', 1], ['potato', 1.5, 'potatoes'], ['veg', 1, 'veg']] },
  { id: 'steak', slots: ['d'], photo: 'beef', needs: ['beef', 'potatoes'], parts: [['steak', 0.75], ['potato', 1], ['veg', 1, 'veg']] },
  { id: 'chickenPap', slots: ['d'], photo: 'chicken', needs: ['chicken', 'pap'], parts: [['chicken', 1], ['pap', 1], ['chakalaka', 0.5, 'veg']] },
  { id: 'chickenRice', slots: ['d', 'l'], photo: 'plate', needs: ['chicken', 'rice'], parts: [['chicken-breast', 1.2], ['brown-rice', 1], ['broccoli', 1, 'veg']] },
  { id: 'chickenPotato', slots: ['d'], photo: 'chicken', needs: ['chicken', 'potatoes'], parts: [['chicken', 1], ['potato', 1.5], ['veg', 1, 'veg']] },
  { id: 'lentilCurry', slots: ['d', 'l'], photo: 'beans', needs: ['beans', 'rice'], parts: [['lentils', 1], ['rice', 1], ['veg', 1, 'veg']] },
  { id: 'omelette', slots: ['d', 'l'], photo: 'eggs', needs: ['eggs', 'veg'], parts: [['egg', 3], ['veg', 1], ['brown-bread', 1, 'bread']] },
  // Snacks
  { id: 'yoghurtFruit', slots: ['s'], photo: 'yoghurt', needs: ['dairy'], parts: [['yoghurt', 1], ['strawberries', 0.5, 'fruit']] },
  { id: 'apple', slots: ['s'], photo: 'snack', needs: ['fruit'], parts: [['apple', 1]] },
  { id: 'banana', slots: ['s'], photo: 'fruit', needs: ['fruit'], parts: [['banana', 1]] },
  { id: 'peanuts', slots: ['s'], photo: 'nuts', needs: ['nuts'], parts: [['peanuts', 1]] },
  { id: 'boiledEggs', slots: ['s'], photo: 'eggs', needs: ['eggs'], parts: [['egg', 2]] },
  { id: 'biltong', slots: ['s'], photo: 'beef', needs: ['beef'], parts: [['biltong', 0.6]] },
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
function pool(slot: Slot, a: MealAnswers): Idea[] {
  const fits = (strict: boolean) => IDEAS.filter(i => i.slots.includes(slot) && partsFor(i, a, strict));
  let list = fits(true);
  if (!list.length) list = fits(false); // very picky: fall back to anything they're allowed to eat
  const liked = list.filter(i => i.like && a.meals.includes(i.like));
  if (liked.length >= 2) return liked;
  return [...liked, ...list.filter(i => !liked.includes(i))];
}

function scaled(idea: Idea, a: MealAnswers, slot: Slot, targetKcal: number): PlanMeal {
  const parts = partsFor(idea, a, false) ?? [];
  const base = parts.map(([id, n]) => ({ id, g: (commonById(id)?.g ?? 100) * n }));
  const kcalOf = (id: string, g: number) => ((commonById(id)?.kcal ?? 0) * g) / 100;
  const baseKcal = base.reduce((sum, p) => sum + kcalOf(p.id, p.g), 0) || 1;
  const factor = Math.min(2.2, Math.max(0.5, targetKcal / baseKcal));
  const items = base.map(p => ({ food: p.id, g: Math.max(5, Math.round((p.g * factor) / 5) * 5) }));
  let kcal = 0;
  let protein = 0;
  for (const it of items) {
    const f = commonById(it.food);
    if (!f) continue;
    kcal += (f.kcal * it.g) / 100;
    protein += (f.protein * it.g) / 100;
  }
  return { idea: idea.id, slot: MEAL_OF[slot], items, kcal: Math.round(kcal), protein: Math.round(protein) };
}

export function buildMealPlan(a: MealAnswers, kcalTarget: number): MealPlan {
  const slots = SLOTS[a.pattern];
  const days: PlanMeal[][] = [];
  for (let d = 0; d < 7; d++) {
    const used = new Set<string>();
    const meals: PlanMeal[] = [];
    slots.forEach(({ slot, share }, pos) => {
      const list = pool(slot, a);
      if (!list.length) return;
      let k = (d + pos * 3) % list.length;
      for (let tries = 0; tries < list.length && used.has(list[k].id); tries++) k = (k + 1) % list.length;
      used.add(list[k].id);
      meals.push(scaled(list[k], a, slot, kcalTarget * share));
    });
    days.push(meals);
  }
  return { kcal: kcalTarget, answers: a, days, updatedAt: Date.now() };
}

/** Another idea for the same meal (the next one in line), sized to the same amount of food. */
export function swapMeal(plan: MealPlan, day: number, index: number): PlanMeal | null {
  const current = plan.days[day]?.[index];
  if (!current) return null;
  const slot = (Object.keys(MEAL_OF) as Slot[]).find(s => MEAL_OF[s] === current.slot)!;
  const others = new Set(plan.days[day].filter((_, i) => i !== index).map(m => m.idea));
  const list = pool(slot, plan.answers).filter(i => !others.has(i.id));
  if (list.length < 2) return null;
  const at = list.findIndex(i => i.id === current.idea);
  const next = list[(at + 1) % list.length];
  const share = SLOTS[plan.answers.pattern].filter(s => s.slot === slot);
  const target = current.kcal || (plan.kcal * (share[0]?.share ?? 0.25));
  return scaled(next, plan.answers, slot, target);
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
