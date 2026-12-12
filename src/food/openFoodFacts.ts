// Food lookups from Open Food Facts (https://openfoodfacts.org): a free, open database of
// millions of packaged foods from around the world, South Africa included. Its data is
// added by volunteers, so values can be missing or wrong; the app lets people fix them.
//
// Their rules for apps: search at most ~10 times a minute (so we search when the person
// presses Search, not on every key), barcode lookups ~100 a minute, and say who you are.
import { Platform } from 'react-native';

import type { Per100 } from '@/store/types';
import { toProduct, type FoodProduct } from './offProduct';

export { toProduct, type FoodProduct };

const FIELDS = 'code,product_name,generic_name,brands,quantity,product_quantity_unit,serving_size,serving_quantity,nutriments';
// Browsers don't allow apps to set User-Agent, so only phones send it.
const HEADERS: Record<string, string> = Platform.OS === 'web' ? {} : { 'User-Agent': 'MultiStride/1.6 (Android/iOS app)' };
const TIMEOUT_MS = 12_000;

async function getJson(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Search foods by name. Throws when offline or the service is down. */
export async function searchFoods(query: string): Promise<FoodProduct[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=30&fields=${FIELDS}`;
  const json = (await getJson(url)) as { hits?: Record<string, unknown>[] } | null;
  const seen = new Set<string>();
  const out: FoodProduct[] = [];
  for (const hit of json?.hits ?? []) {
    const p = toProduct(hit);
    if (p && !seen.has(p.code)) {
      seen.add(p.code);
      out.push(p);
    }
  }
  return out;
}

/** Look up one product by its barcode. Returns null when it isn't in the database. */
export async function productByBarcode(code: string): Promise<FoodProduct | null> {
  const clean = code.replace(/\D/g, '');
  if (!clean) return null;
  const url = `https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS}`;
  const json = (await getJson(url)) as { status?: number; product?: Record<string, unknown> } | null;
  if (!json || json.status === 0 || !json.product) return null;
  return toProduct({ ...json.product, code: json.product.code ?? clean });
}

// Products seen recently, so opening one from the search list doesn't need another download.
const cache = new Map<string, FoodProduct>();
export const rememberProduct = (p: FoodProduct) => {
  cache.set(p.code, p);
  if (cache.size > 200) cache.delete(cache.keys().next().value as string);
};
export const cachedProduct = (code: string) => cache.get(code);

/** Nutrition for an amount in g/ml, from values per 100. */
export function forAmount(per100: Per100, amount: number) {
  const f = amount / 100;
  const r = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * f * 10) / 10);
  return { kcal: Math.round((per100.kcal ?? 0) * f), protein: r(per100.protein), carbs: r(per100.carbs), fat: r(per100.fat) };
}
