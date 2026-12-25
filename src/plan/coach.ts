// THE COACH: looks at one day of the meal plan and says the one thing that would help most, with a fix
// that takes one tap. In this order:
//  1. Far from the food goal (under 80%): how much food and protein is still to go.
//  2. Short on protein (under 95% of the goal): up to three foods that close the gap, a protein shake
//     first, each in an amount that gets the day to the goal. Only foods they eat (vegetarian, no fish,
//     no milk...), foods they said they like before others.
//  3. Too much food (over 5%): a bit less of the foods lowest in protein (rice, bread, pasta...), named, so the
//     protein stays. When that isn't enough: the meals made to fit again (plans the app made), or the biggest
//     meal made smaller (meals people made themselves).
//  4. Too little food (under 5%): the meals made to fit again, or a snack to add, sized to what's missing.
// When a protein food is added, the day is kept on its food goal the same way: a bit less of the foods lowest
// in protein, so the protein that was added stays and one tap is enough. Nothing changes until they tap, and
// the coach says what it changed.
// The protein goal comes from the plan (1.6 g per kg of body weight).
import { commonById, suggestFor } from '@/food/common';
import type { FoodAvoid, FoodLike, MealAnswers, MealItem, MealPlan, PlanMeal } from '@/store/types';
import { addItem, dayTotals, itemInfo, itemStep, stepItem, withTotals } from './mealPlan';
import type { PlanPhoto } from './photos';

/** Off the food goal by more than this share: the coach says so. */
export const KCAL_NEAR = 0.05;
/** Less protein than this share of the goal: the coach suggests more. */
export const PROTEIN_NEAR = 0.95;
/** Less food than this share of the goal: the day isn't finished yet. */
export const KCAL_FAR = 0.8;

type Group = 'shake' | 'egg' | 'dairy' | 'meat' | 'fish' | 'plant' | 'fruit' | 'nuts';
interface Extra {
  food: string;
  group: Group;
  like: FoodLike;
  photo: PlanPhoto;
  amounts: number[]; // grams, smallest first: whole eggs, scoops, tins, tubs or round numbers
  idea?: string; // the ready-made snack it is (its name and photo), when there is one
}

// Foods high in protein and low in fat, that need no cooking or are quick. In the order the coach likes them.
// prettier-ignore
const PROTEIN: Extra[] = [
  { food: 'shake', group: 'shake', like: 'shake', photo: 'shake', amounts: [30, 60], idea: 'shakeWater' }, // 1 scoop: 23 g protein, 120 kcal
  { food: 'egg', group: 'egg', like: 'eggs', photo: 'eggs', amounts: [100, 150, 200] }, // 2, 3 or 4 boiled eggs
  { food: 'greek-yoghurt', group: 'dairy', like: 'dairy', photo: 'yoghurt', amounts: [125, 175, 250] },
  { food: 'chicken-breast', group: 'meat', like: 'chicken', photo: 'chicken', amounts: [75, 100, 150] },
  { food: 'tuna', group: 'fish', like: 'fish', photo: 'fish', amounts: [60, 120] }, // half a tin, a tin
  { food: 'cottage-cheese', group: 'dairy', like: 'cheese', photo: 'cheese', amounts: [100, 150, 200, 250] },
  { food: 'biltong', group: 'meat', like: 'beef', photo: 'beef', amounts: [25, 50, 75] }, // southern Africa only
  { food: 'tofu', group: 'plant', like: 'beans', photo: 'beans', amounts: [100, 150, 200] },
  { food: 'edamame', group: 'plant', like: 'beans', photo: 'beans', amounts: [75, 150] },
];
// Snacks that add food energy when a day comes up short.
// prettier-ignore
const ENERGY: Extra[] = [
  { food: 'banana', group: 'fruit', like: 'fruit', photo: 'fruit', amounts: [118, 236] },
  { food: 'nuts', group: 'nuts', like: 'nuts', photo: 'nuts', amounts: [30, 45, 60] },
  { food: 'yoghurt', group: 'dairy', like: 'dairy', photo: 'yoghurt', amounts: [175, 350] },
  { food: 'peanuts', group: 'nuts', like: 'nuts', photo: 'nuts', amounts: [30, 45, 60] },
];

/** A food the coach suggests, in the amount it suggests, and what that adds to the day. */
export interface CoachOption {
  item: MealItem;
  idea: string; // 'own', or a ready-made snack like the protein shake
  photo: PlanPhoto;
  kcal: number;
  protein: number;
  reaches: boolean; // gets the day to the goal on its own
}

export type Coach =
  | { kind: 'toGo'; kcal: number; protein: number }
  | { kind: 'protein'; have: number; goal: number; options: CoachOption[] }
  // trim: the day with a bit less of the foods lowest in protein, when that is enough; shrink: else, in meals
  // they made, the meal to make smaller
  | { kind: 'over'; kcal: number; trim: PlanMeal[] | null; shrink: number | null }
  | { kind: 'under'; kcal: number; options: CoachOption[] }
  | { kind: 'good' };

type Who = Pick<MealAnswers, 'foods' | 'avoid'> & { region?: string | null };

function eats(x: Extra, avoid: FoodAvoid[], region?: string | null) {
  if ((avoid.includes('vegetarian') || avoid.includes('noFish')) && x.group === 'fish') return false;
  if (avoid.includes('vegetarian') && x.group === 'meat') return false;
  if (avoid.includes('noDairy') && (x.group === 'dairy' || x.group === 'shake')) return false;
  const f = commonById(x.food);
  return !!f && suggestFor(f, region);
}

/** A food in one amount, as a suggestion (`reaches` is worked out after). */
function option(x: Extra, g: number): CoachOption {
  const meal = withTotals({ idea: 'own', slot: 'snack', items: [{ food: x.food, g }], kcal: 0, protein: 0, carbs: 0, fat: 0 });
  return { item: { food: x.food, g }, idea: x.idea ?? 'own', photo: x.photo, kcal: meal.kcal, protein: meal.protein, reaches: false };
}

/**
 * Up to three suggestions. Each food in the smallest of its amounts that `reaches` the goal (or its biggest
 * when none does). Ones that reach it first, then the first food on the list (the shake), then foods they
 * like, and each from a different group (not two dairy ones) where possible. Never a food the day already
 * has as a snack (a second protein shake): something different instead.
 */
function pick(list: Extra[], who: Who | undefined, meals: PlanMeal[], reaches: (o: CoachOption) => boolean): CoachOption[] {
  const likes = new Set(who?.foods ?? []);
  const snacked = new Set(meals.filter(m => m.slot === 'snack').flatMap(m => m.items.map(it => it.food)));
  const ranked = list
    .filter(x => eats(x, who?.avoid ?? [], who?.region) && !snacked.has(x.food))
    .map((x, i) => {
      const sizes = x.amounts.map(g => option(x, g));
      const o = sizes.find(reaches);
      return { x, o: o ? { ...o, reaches: true } : sizes[sizes.length - 1], rank: i === 0 ? 0 : likes.has(x.like) ? 1 : 2, i };
    })
    .sort((a, b) => Number(b.o.reaches) - Number(a.o.reaches) || a.rank - b.rank || a.i - b.i);
  const out: typeof ranked = [];
  for (const r of ranked) if (out.length < 3 && !out.some(o => o.x.group === r.x.group)) out.push(r);
  for (const r of ranked) if (out.length < 3 && !out.includes(r)) out.push(r);
  return out.map(r => r.o);
}

/** What the coach says about a day. `keep`: meals already eaten (never changed). `own`: meals they made themselves. */
export function coachDay(meals: PlanMeal[], goal: number, proteinGoal: number, who: Who | undefined, keep: Set<number>, own: boolean): Coach | null {
  if (!goal || !meals.some(m => m.items.length)) return null;
  const { kcal, protein } = dayTotals(meals);
  if (kcal < goal * KCAL_FAR) return { kind: 'toGo', kcal: goal - kcal, protein: Math.max(0, proteinGoal - protein) };
  if (proteinGoal > 0 && protein < proteinGoal * PROTEIN_NEAR) {
    // Worked out on the day as it will be: in plans the app made, other foods get a bit less to stay on the food goal.
    // "Reaches" means the day is then good enough that the coach goes quiet.
    const reaches = (o: CoachOption) => dayTotals(takeSuggestion(meals, o, goal, keep, own)).protein >= proteinGoal * PROTEIN_NEAR;
    return { kind: 'protein', have: protein, goal: proteinGoal, options: pick(PROTEIN, who, meals, reaches) };
  }
  if (kcal > goal * (1 + KCAL_NEAR)) {
    // First a bit less of the foods lowest in protein, in the meals not eaten yet (in plans the app made: not
    // the ones changed by hand either). Not enough: in meals they made, the biggest one not eaten yet smaller.
    const trim = trimFood(meals, i => !keep.has(i) && (own || !meals[i].custom), kcal - goal).meals;
    const fits = dayTotals(trim).kcal <= goal * (1 + KCAL_NEAR);
    const open = meals.map((m, i) => ({ m, i })).filter(x => !keep.has(x.i) && x.m.items.length);
    const biggest = open.length ? open.reduce((a, b) => (b.m.kcal > a.m.kcal ? b : a)).i : null;
    return { kind: 'over', kcal: kcal - goal, trim: fits ? trim : null, shrink: own && !fits ? biggest : null };
  }
  if (kcal < goal * (1 - KCAL_NEAR)) {
    const reaches = (o: CoachOption) => kcal + o.kcal >= goal * (1 - KCAL_NEAR) && kcal + o.kcal <= goal * (1 + KCAL_NEAR);
    return { kind: 'under', kcal: goal - kcal, options: own ? pick(ENERGY, who, meals, reaches) : [] };
  }
  return { kind: 'good' };
}

/** Adds a suggestion to the day as a snack: before dinner if dinner isn't eaten yet (and nothing after it
 *  is), otherwise at the end, so "I ate it" ticks stay on the right meals. Gives the day and where it went. */
export function addCoachSnack(meals: PlanMeal[], o: CoachOption, keep: Set<number>): { meals: PlanMeal[]; at: number } {
  const snack = withTotals({ idea: o.idea, slot: 'snack', items: [o.item], kcal: 0, protein: 0, carbs: 0, fat: 0, custom: true });
  const dinner = meals.findIndex(m => m.slot === 'dinner');
  const lastKept = keep.size ? Math.max(...keep) : -1;
  const at = dinner > lastKept ? dinner : meals.length;
  return { meals: [...meals.slice(0, at), snack, ...meals.slice(at)], at };
}

/** Foods where less than this share of the energy is protein can be eaten less of: rice (8%), potatoes,
 *  pap, pasta, oats, bread (21%), avocado, peanut butter... (eggs are 35%, chicken breast 75%). */
const LOW_PROTEIN = 0.22;
/** Whole meals in one food (a wrap, a burger, pizza): never cut, they carry the meal's protein too. */
const WHOLE = new Set(['wrap', 'burger', 'pizza', 'pancake', 'sandwich', 'burrito', 'taco', 'hot-dog', 'meat-pie', 'bunny', 'lasagne']);
const proteinShare = (n: { kcal: number; protein: number }) => (n.kcal > 0 ? (n.protein * 4) / n.kcal : 1);
/** Vegetables, salad, most fruit and milk (under this many kcal per 100 g) are never cut: little energy, lots of good. */
const LIGHT = 70;

/**
 * Cuts about `by` kcal from the meals `can` allows: less of the food lowest in protein first (all of it, in
 * turns: the rice at lunch, then the rice at dinner...), then of the next one, one step at a time and never
 * below half of what there was. So the protein stays, and it's easy to say what changed ("a bit less rice").
 * Gives the day and how much it cut.
 */
export function trimFood(meals: PlanMeal[], can: (i: number) => boolean, by: number): { meals: PlanMeal[]; cut: number } {
  const out = meals.map(m => ({ ...m, items: m.items.slice() }));
  const share = (it: MealItem) => proteinShare(itemInfo(it).nums);
  const kcalOf = (it: MealItem) => itemInfo(it).nums.kcal;
  const cands = meals
    .flatMap((m, mi) => (can(mi) ? m.items.map((it, ii) => ({ mi, ii, it, food: it.own ? `own:${it.own.name}` : it.food })) : []))
    .filter(({ it }) => {
      const { unit, nums } = itemInfo(it);
      const light = unit !== 'portion' && it.g > 0 && (nums.kcal / it.g) * 100 < LIGHT;
      return nums.kcal > 0 && !light && !WHOLE.has(it.food) && share(it) < LOW_PROTEIN;
    })
    .sort((a, b) => share(a.it) - share(b.it));
  let cut = 0;
  for (const food of new Set(cands.map(c => c.food))) {
    let more = true;
    while (cut < by - 10 && more) {
      more = false;
      for (const c of cands) {
        if (c.food !== food || cut >= by - 10) continue;
        const it = out[c.mi].items[c.ii];
        const less = stepItem(it, -1);
        const saves = kcalOf(it) - kcalOf(less);
        // Not below half, and not a step much bigger than what's left to cut (a whole potato for 40 kcal).
        if (less.g >= it.g || less.g < c.it.g / 2 - 0.001 || cut + saves > by + Math.max(30, by * 0.25)) continue;
        cut += saves;
        out[c.mi].items[c.ii] = less;
        more = true;
      }
    }
  }
  return { meals: out.map((m, i) => (m.items.some((it, k) => it.g !== meals[i].items[k].g) ? withTotals(m) : meals[i])), cut };
}

/** Makes one meal smaller so the day comes down by `by` kcal: first less of its foods lowest in protein, and
 *  when that isn't enough, everything in it a bit less (at most by half), in its normal steps (whole eggs, 25 g
 *  of rice...). Always at least a bit smaller. */
export function shrinkMeal(meals: PlanMeal[], index: number, by: number): PlanMeal[] {
  const m = meals[index];
  if (!m || m.kcal <= 0) return meals;
  const trimmed = trimFood(meals, i => i === index, by);
  const left = by - trimmed.cut;
  let next: PlanMeal = { ...trimmed.meals[index], custom: true };
  if (left > 10) {
    const factor = Math.max(0.5, (next.kcal - left) / next.kcal);
    next = withTotals({
      ...next,
      items: next.items.map(it => {
        const step = itemStep(it);
        return { ...it, g: Math.max(step, Math.round((it.g * factor) / step) * step) };
      }),
    });
  }
  // Small changes can round back to the same amounts (2 eggs × 0.97 is still 2 eggs): then one step less of its biggest food.
  if (next.kcal >= m.kcal) {
    const kcalOf = (it: MealItem) => itemInfo(it).nums.kcal;
    const big = m.items.reduce((b, it, i) => (kcalOf(it) > kcalOf(m.items[b]) && it.g > itemStep(it) ? i : b), 0);
    next = withTotals({ ...m, custom: true, items: m.items.map((it, i) => (i === big ? stepItem(it, -1) : it)) });
  }
  return meals.map((x, i) => (i === index ? next : x));
}

/** Adds a suggestion to the day, and keeps the day on its food goal: what it adds comes off the foods lowest
 *  in protein in the meals not eaten yet (in plans the app made: not the ones changed by hand either). In
 *  plans the app made, if that isn't enough, a snack low in protein later in the day goes (the shake instead
 *  of the apple); a snack people made themselves never goes. */
export function takeSuggestion(meals: PlanMeal[], o: CoachOption, goal: number, keep: Set<number>, own: boolean): PlanMeal[] {
  const added = addCoachSnack(meals, o, keep);
  const near = goal * 0.02;
  const overBy = (ms: PlanMeal[]) => dayTotals(ms).kcal - goal;
  if (overBy(added.meals) <= near) return added.meals;
  const free = (m: PlanMeal, i: number) => i !== added.at && !keep.has(i) && (own || !m.custom);
  let day = trimFood(added.meals, i => free(added.meals[i], i), overBy(added.meals)).meals;
  if (own || overBy(day) <= near) return day;
  // Only snacks after the last meal eaten, so "I ate it" ticks stay on the right meals.
  const lastKept = keep.size ? Math.max(...keep) : -1;
  const spare = day
    .map((m, i) => ({ m, i }))
    .filter(x => x.m.slot === 'snack' && x.i > lastKept && free(x.m, x.i) && proteinShare(x.m) < LOW_PROTEIN && x.m.kcal <= overBy(day) + goal * 0.03)
    .sort((a, b) => proteinShare(a.m) - proteinShare(b.m))[0];
  if (spare) day = day.filter((_, i) => i !== spare.i);
  return day;
}

/** What a change to the day took off, to tell people: the foods there's less of now, and the foods that are
 *  gone (a snack taken away). Their names, the biggest change first. */
export function lessOf(before: PlanMeal[], after: PlanMeal[]): { less: string[]; gone: string[] } {
  const sum = (ms: PlanMeal[]) => {
    const by = new Map<string, { name: string; kcal: number }>();
    for (const m of ms)
      for (const it of m.items) {
        const { name, nums } = itemInfo(it);
        const key = it.own ? `own:${name}` : it.food;
        by.set(key, { name, kcal: (by.get(key)?.kcal ?? 0) + nums.kcal });
      }
    return by;
  };
  const now = sum(after);
  const cut = [...sum(before)]
    .map(([key, x]) => ({ name: x.name, left: now.get(key)?.kcal ?? 0, by: x.kcal - (now.get(key)?.kcal ?? 0) }))
    .filter(x => x.by > 1)
    .sort((a, b) => b.by - a.by);
  return { less: cut.filter(x => x.left > 0).map(x => x.name), gone: cut.filter(x => x.left <= 0).map(x => x.name) };
}

/**
 * A plan the app made, with each day brought up to the protein goal the way the coach would do it: a protein
 * food added (a shake, eggs, yoghurt, chicken...) and a bit less of the foods lowest in protein, so the day
 * stays on its food goal. The foods take turns over the week, so it isn't the same snack every day. People who
 * want just 3 meals get no snack: the food goes in a meal (shakes, eggs and yoghurt with breakfast, chicken,
 * fish or tofu with the meal lowest in protein).
 */
export function aimProtein(plan: MealPlan, proteinGoal: number): MealPlan {
  if (!(proteinGoal > 0) || plan.own) return plan;
  const none = new Set<number>();
  const days = plan.days.map((day, d) => {
    let out = day;
    let filled = -1; // the meal the first protein food went in: the next one goes in another
    for (let round = 0; round < 2; round++) {
      const tip = coachDay(out, plan.kcal, proteinGoal, plan.answers, none, false);
      if (tip?.kind !== 'protein' || !tip.options.length) break;
      // The foods in turns; one that would push the day off its food goal is skipped.
      const off = (ms: PlanMeal[]) => Math.max(0, Math.abs(dayTotals(ms).kcal - plan.kcal) - plan.kcal * KCAL_NEAR);
      // Shakes only for people who said they have them (like the plan maker); foods they like first.
      const likes = (o: CoachOption) => plan.answers.foods.includes(PROTEIN.find(x => x.food === o.item.food)?.like as FoodLike);
      const opts = tip.options.filter(o => o.item.food !== 'shake' || likes(o)).sort((x, y) => +likes(y) - +likes(x));
      const liked = opts.filter(likes).length || opts.length;
      let took: PlanMeal[] | null = null;
      for (let k = 0; k < opts.length && !took; k++) {
        const o = opts[k < liked ? (d + round + k) % liked : k];
        const next = takeSuggestion(out, o, plan.kcal, none, false);
        const at = next.findIndex(m => m.custom && m.slot === 'snack' && m.idea === o.idea && m.items.length === 1 && m.items[0].food === o.item.food);
        if (at < 0 || off(next) > off(out)) continue;
        took = next.map((m, i) => (i === at ? { ...m, custom: undefined } : m)); // made by the app, not by hand
        if (plan.answers.pattern === 'three') ({ meals: took, to: filled } = intoMeal(took, at, filled));
      }
      if (!took) break;
      out = took;
    }
    return out;
  });
  return { ...plan, days };
}

const WITH_BREAKFAST = new Set<Group>(['shake', 'egg', 'dairy']);

/** The snack at `at` put into a meal instead (same day totals), not the meal at `not`. Says which meal (its
 *  place once the snack is gone). */
function intoMeal(meals: PlanMeal[], at: number, not: number): { meals: PlanMeal[]; to: number } {
  const item = meals[at].items[0];
  const group = PROTEIN.find(x => x.food === item.food)?.group;
  const place = (i: number) => (i > at ? i - 1 : i);
  const mains = meals.map((m, i) => ({ m, i })).filter(x => x.m.slot !== 'snack' && !x.m.custom && place(x.i) !== not);
  const breakfast = mains.find(x => x.m.slot === 'breakfast');
  const lowest = mains.filter(x => x.m.slot !== 'breakfast').sort((a, b) => proteinShare(a.m) - proteinShare(b.m))[0];
  const to = (group && WITH_BREAKFAST.has(group) ? breakfast ?? lowest : lowest ?? breakfast)?.i;
  if (to === undefined) return { meals, to: not };
  return { meals: meals.map((m, i) => (i === to ? withTotals({ ...m, items: addItem(m.items, item) }) : m)).filter((_, i) => i !== at), to: place(to) };
}
