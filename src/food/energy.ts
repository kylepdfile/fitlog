// Checks for food energy numbers that come from outside FitLog (product labels).
// Kept free of app code so tests/foods.test.ts can check it on every build.

/**
 * kcal per 100 g/ml from a product label, checked. People add products to Open Food Facts by
 * hand, and mistakes happen: the kJ number typed in the kcal box, or a kcal number that doesn't
 * fit the protein, carbs and fat at all. Food can't have more than ~900 kcal per 100 g (pure fat).
 * When the label's protein, carbs and fat are known, they decide: the energy must roughly match
 * 4 kcal per g of protein and carbs, 9 per g of fat, 7 per g of alcohol and 2 per g of fibre.
 * Returns undefined when it can't be worked out (then the person types it).
 */
export function checkedKcal(
  kcal: number | undefined,
  kj: number | undefined,
  protein?: number,
  carbs?: number,
  fat?: number,
  alcohol = 0,
  fibre = 0,
): number | undefined {
  const fromMacros =
    protein !== undefined && carbs !== undefined && fat !== undefined ? protein * 4 + carbs * 4 + fat * 9 + alcohol * 7 + fibre * 2 : undefined;
  const fits = (v: number) => fromMacros === undefined || Math.abs(v - fromMacros) <= Math.max(25, fromMacros * 0.25);
  const candidates = [kcal, kj !== undefined ? kj / 4.184 : undefined, kcal !== undefined ? kcal / 4.184 : undefined].filter(
    (v): v is number => v !== undefined && v <= 900,
  );
  // The label's own kcal if it fits, then its kJ, then "kcal" that was really kJ.
  const good = candidates.find(fits);
  if (good !== undefined) return good;
  if (fromMacros !== undefined && fromMacros <= 900) return fromMacros;
  return undefined;
}
