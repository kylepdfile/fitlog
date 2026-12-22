// The name a planned meal shows. Some meal names say a food the meal can be without: it's left out for
// people who don't eat it (no broccoli in "Chicken, rice and broccoli" for someone who didn't tick
// vegetables), or they took it out themselves. Then the name says what's really in the meal.
import type { PlanMeal } from '@/store/types';

// Per meal: foods that are missing, and the name to use then (a key of planMaker.idea). The first that fits.
// prettier-ignore
const WITHOUT: Record<string, [missing: string[], name: string][]> = {
  chickenRice: [[['broccoli'], 'chickenRiceOnly']],
  chickenPap: [[['chakalaka'], 'chickenPapOnly']],
  cheeseSandwich: [[['tomato'], 'cheeseSandwichOnly']],
  yoghurtFruit: [[['strawberries'], 'yoghurtOnly']],
  fishVeg: [[['veg', 'potato'], 'fishOnly'], [['veg'], 'fishPotato']],
};

/** The key of a meal's name in planMaker.idea. */
export function mealNameKey(m: Pick<PlanMeal, 'idea' | 'items'>): string {
  const missing = (food: string) => !m.items.some(it => it.food === food);
  return WITHOUT[m.idea]?.find(([foods]) => foods.every(missing))?.[1] ?? m.idea;
}

/** The names meals can have besides their own (the tests check each one has words). */
export const OTHER_NAMES = Object.values(WITHOUT).flatMap(list => list.map(([, name]) => name));
