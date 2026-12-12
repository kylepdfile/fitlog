// Checks the food numbers MultiStride shows and adds up, on every build. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkedKcal } from '@/food/energy';
import { COMMON_FOODS, commonById, commonToFood } from '@/food/common';
import { kcalTo, KJ_PER_KCAL, toKcal } from '@/lib/util';

test('every built-in food has believable numbers', () => {
  const ids = new Set<string>();
  for (const f of COMMON_FOODS) {
    assert.ok(!ids.has(f.id), `two foods called ${f.id}`);
    ids.add(f.id);
    assert.ok(f.g > 0 && f.g <= 500, `${f.id}: portion ${f.g}`);
    // Nothing has more than ~900 kcal per 100 g (pure fat is 900).
    assert.ok(f.kcal >= 0 && f.kcal <= 900, `${f.id}: ${f.kcal} kcal per 100`);
    assert.ok(f.protein >= 0 && f.protein <= 100, `${f.id}: ${f.protein} g protein per 100`);
    // Protein has 4 kcal per gram, so it can't be more energy than the food has.
    assert.ok(f.protein * 4 <= f.kcal + 5, `${f.id}: protein (${f.protein} g) is more energy than the food (${f.kcal} kcal)`);
  }
});

test('everyday foods match official food tables (USDA FoodData Central, SA food tables), within 10%', () => {
  // kcal per 100 g (or ml), as eaten.
  const reference: Record<string, number> = {
    egg: 143, toast: 265, 'brown-bread': 247, oats: 71, milk: 61, banana: 89, apple: 52, orange: 47, avocado: 160,
    'peanut-butter': 588, butter: 717, cheese: 403, sugar: 387, 'chicken-breast': 165, rice: 130, 'brown-rice': 112,
    pasta: 158, potato: 87, 'sweet-potato': 90, broccoli: 34, tomato: 18, carrot: 41, lentils: 116, 'baked-beans': 94,
    peanuts: 567, strawberries: 32, grapes: 69, tuna: 116, fish: 105, honey: 304, beer: 43, wine: 83, cooldrink: 42,
  };
  for (const [id, kcal] of Object.entries(reference)) {
    const f = commonById(id);
    if (!f) assert.fail(`missing ${id}`);
    assert.ok(Math.abs(f.kcal - kcal) <= kcal * 0.1, `${id}: ${f.kcal} vs ${kcal} in the tables`);
  }
});

test('adding a food adds the right amount', () => {
  const egg = commonById('egg')!;
  assert.equal(commonToFood(egg).kcal, Math.round((143 * 50) / 100)); // 1 egg: 72 kcal
  assert.equal(commonToFood(egg, 3).kcal, Math.round((143 * 150) / 100)); // 3 eggs: 215 kcal
  const banana = commonById('banana')!;
  assert.equal(commonToFood(banana).kcal, 105);
});

test('kJ and kcal convert exactly (1 kcal = 4.184 kJ)', () => {
  assert.equal(KJ_PER_KCAL, 4.184);
  assert.equal(kcalTo(1000, 'kJ'), 4184);
  assert.equal(toKcal(4184, 'kJ'), 1000);
  for (const k of [0, 1, 95, 1640, 2150, 3500]) assert.ok(Math.abs(toKcal(kcalTo(k, 'kJ'), 'kJ') - k) < 1e-9);
  assert.equal(kcalTo(2150, 'kcal'), 2150);
});

test('product labels with mistakes are caught (barcode foods)', () => {
  // A normal label: kept.
  assert.equal(checkedKcal(350, 1464, 10, 60, 7), 350);
  // The kJ number typed in the kcal box (1,464 "kcal" for oats): fixed to 350.
  assert.ok(Math.abs(checkedKcal(1464, undefined, 10, 60, 7)! - 350) < 1);
  // Only kJ given: converted.
  assert.ok(Math.abs(checkedKcal(undefined, 1464)! - 350) < 1);
  // kcal far from what protein, carbs and fat add up to (a typo): the macros decide.
  assert.equal(checkedKcal(35, undefined, 10, 60, 7), 10 * 4 + 60 * 4 + 7 * 9);
  // Impossible (over 900 per 100 g) with nothing to check against: converted from kJ.
  assert.ok(Math.abs(checkedKcal(2000, undefined)! - 2000 / 4.184) < 1);
  // Water and diet drinks: 0 is fine.
  assert.equal(checkedKcal(0, 0, 0, 0, 0), 0);
  // Nothing at all: unknown (the person types it).
  assert.equal(checkedKcal(undefined, undefined), undefined);
  // Alcohol counts (beer: 43 kcal, 3.6 g carbs, 0.5 g protein, ~3.9 g alcohol).
  assert.equal(checkedKcal(43, undefined, 0.5, 3.6, 0, 3.9), 43);
});
