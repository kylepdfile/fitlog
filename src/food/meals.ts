// Meals and "recent foods" helpers shared by the Today card and the food screens.
import type { DayLog, FoodItem, Meal } from '@/store/types';

export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const isMeal = (v: unknown): v is Meal => typeof v === 'string' && (MEALS as string[]).includes(v);

/** A sensible meal for right now. */
export function defaultMeal(): Meal {
  const h = new Date().getHours();
  return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack';
}

/** Foods eaten before, newest first, each only once (same barcode or same name = same food). */
export function recentFoods(days: Record<string, DayLog>, limit = 25): FoodItem[] {
  const all = Object.values(days).flatMap(d => d.food);
  all.sort((a, b) => b.time - a.time);
  const seen = new Set<string>();
  const out: FoodItem[] = [];
  for (const f of all) {
    const k = f.barcode || f.name.trim().toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(f);
    if (out.length >= limit) break;
  }
  return out;
}

/** Find a food anywhere in the history by its id. */
export function findFood(days: Record<string, DayLog>, id: string): FoodItem | undefined {
  for (const d of Object.values(days)) {
    const f = d.food.find(x => x.id === id);
    if (f) return f;
  }
  return undefined;
}
