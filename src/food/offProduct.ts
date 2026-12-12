// Turns one Open Food Facts product into what MultiStride needs. Kept free of phone code, so
// tests/foods.test.ts can check it on every build.
import type { Per100 } from '@/store/types';
import { checkedKcal } from './energy';

export interface FoodProduct {
  code: string; // barcode
  name: string;
  brand?: string;
  quantity?: string; // pack size as printed, e.g. "500 g"
  unit: 'g' | 'ml';
  servingG?: number; // one serving in g/ml, when the label gives it
  servingLabel?: string; // e.g. "40 g" or "2 rusks (40 g)"
  per100: Per100;
}


const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
const round1 = (n: number | undefined) => (n === undefined ? undefined : Math.round(n * 10) / 10);

/** Turn one Open Food Facts product into what MultiStride needs, or null when it has no name. */
export function toProduct(raw: Record<string, unknown>): FoodProduct | null {
  const name = String(raw.product_name || raw.generic_name || '').trim();
  const code = String(raw.code || '').trim();
  if (!name || !code) return null;
  const brandsRaw = raw.brands;
  const brand = (Array.isArray(brandsRaw) ? brandsRaw[0] : typeof brandsRaw === 'string' ? brandsRaw.split(',')[0] : undefined)
    ?.toString()
    .replace(/^[a-z]{2}:/, '')
    .trim();
  const n = (raw.nutriments ?? {}) as Record<string, unknown>;
  const protein = num(n.proteins_100g);
  const carbs = num(n.carbohydrates_100g);
  const fat = num(n.fat_100g);
  // Calories: use kcal if given, else convert kJ (South African labels often only show kJ), else work it out from protein/carbs/fat.
  const kcal = checkedKcal(num(n['energy-kcal_100g']), num(n['energy-kj_100g']) ?? num(n.energy_100g), protein, carbs, fat, num(n.alcohol_100g), num(n.fiber_100g));
  const quantity = typeof raw.quantity === 'string' ? raw.quantity.trim() : undefined;
  const unitRaw = String(raw.product_quantity_unit ?? '').toLowerCase();
  const unit: 'g' | 'ml' = unitRaw === 'ml' || unitRaw === 'l' || /\d\s*(ml|l)\b/i.test(quantity ?? '') ? 'ml' : 'g';
  const servingG = num(raw.serving_quantity);
  return {
    code,
    name,
    brand: brand || undefined,
    quantity: quantity || undefined,
    unit,
    servingG: servingG && servingG > 0 && servingG < 5000 ? servingG : undefined,
    servingLabel: typeof raw.serving_size === 'string' && raw.serving_size.trim() ? raw.serving_size.trim() : undefined,
    per100: { kcal: kcal === undefined ? undefined : Math.round(kcal), protein: round1(protein), carbs: round1(carbs), fat: round1(fat) },
  };
}
