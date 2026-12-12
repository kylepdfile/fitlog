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

export type MacroName = 'protein' | 'carbs' | 'fat';

/** Which of protein, carbs and fat are unknown (so they can be typed from the label). */
export function missingMacros(v: { protein?: number; carbs?: number; fat?: number }): MacroName[] {
  return (['protein', 'carbs', 'fat'] as const).filter(k => v[k] === undefined);
}

export type TypedEnergyCheck =
  /** Can't check: the energy or one of protein, carbs and fat is missing. */
  | { kind: 'unknown' }
  | { kind: 'ok' }
  /** Typed as kcal, but it only fits as kJ (the label's kJ number in the kcal box). `kcal` is the real kcal. */
  | { kind: 'looksKj'; kcal: number }
  /** Typed as kJ, but it only fits as kcal. `kcal` is the real kcal. */
  | { kind: 'looksKcal'; kcal: number }
  /** Doesn't fit either way. `fromMacros` is what protein, carbs and fat add up to (kcal). */
  | { kind: 'mismatch'; fromMacros: number };

/**
 * Checks an energy number typed from a label (per 100 g/ml) against the protein, carbs and fat.
 * Labels show kJ and kcal, and it's easy to type the wrong one: 80 kJ typed as 80 kcal is 4x too
 * much. Uses the same rule as checkedKcal (within 25%, or 25 kcal for small numbers).
 */
export function checkTypedEnergy(
  typed: number | undefined,
  typedIn: 'kcal' | 'kJ',
  macros: { protein?: number; carbs?: number; fat?: number },
): TypedEnergyCheck {
  const { protein, carbs, fat } = macros;
  if (typed === undefined || protein === undefined || carbs === undefined || fat === undefined) return { kind: 'unknown' };
  const fromMacros = protein * 4 + carbs * 4 + fat * 9;
  const fits = (kcal: number) => Math.abs(kcal - fromMacros) <= Math.max(25, fromMacros * 0.25);
  const asKcal = typedIn === 'kJ' ? typed / 4.184 : typed;
  const other = typedIn === 'kJ' ? typed : typed / 4.184; // the same number read as the other unit
  if (fits(asKcal)) return { kind: 'ok' };
  if (fits(other)) return typedIn === 'kcal' ? { kind: 'looksKj', kcal: other } : { kind: 'looksKcal', kcal: other };
  return { kind: 'mismatch', fromMacros };
}
