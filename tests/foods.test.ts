// Checks the food numbers MultiStride shows and adds up, on every build. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkedKcal, checkTypedEnergy, missingMacros } from '@/food/energy';
import { toProduct } from '@/food/offProduct';
import { COMMON_FOODS, commonById, commonMatches, commonToFood, findFoods, MORE_FOODS, suggestFor } from '@/food/common';
import { understand } from '@/food/understand';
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
    // Added in 1.9.2, straight from USDA FoodData Central (SR Legacy and FNDDS), as eaten.
    bagel: 264, croissant: 406, 'english-muffin': 270, waffle: 312, 'french-toast': 229, 'hash-browns': 197, sausage: 325, 'granola-bar': 443,
    'maple-syrup': 260, 'choc-spread': 539, 'cream-cheese': 350, 'low-fat-milk': 50, 'skim-milk': 34, 'almond-milk': 15, 'oat-milk': 45,
    'soy-milk': 43, 'black-coffee': 1, 'hot-chocolate': 91, 'rye-bread': 259, sourdough: 272, pita: 275, tortilla: 306, naan: 291, roti: 297,
    granola: 489, 'greek-yoghurt': 94, 'cottage-cheese': 98, drumstick: 191, thigh: 232, wings: 254, 'fried-chicken': 267, nuggets: 307,
    'chicken-livers': 167, 'chicken-curry': 107, turkey: 136, 'deli-turkey': 106, 'roast-beef': 115, meatballs: 286, ribs: 397, 'turkey-mince': 203,
    'pork-chop': 209, 'lamb-chop': 297, ham: 164, viennas: 322, 'hot-dog': 296, salmon: 206, tilapia: 128, 'fried-fish': 219, pilchards: 185,
    prawns: 99, 'fish-fingers': 277, tofu: 144, tempeh: 195, edamame: 121, falafel: 333, paneer: 299, chickpeas: 164, 'kidney-beans': 127,
    'black-beans': 132, 'refried-beans': 90, dal: 145, chili: 107, burrito: 298, taco: 246, quesadilla: 294, nachos: 343, 'fried-rice': 174,
    'instant-noodles': 440, ramen: 127, 'egg-noodles': 138, 'rice-noodles': 108, 'pad-thai': 154, sushi: 94, biryani: 104, lasagne: 139,
    'spag-bol': 121, 'mac-cheese': 223, gyro: 184, 'grilled-cheese': 343, pbj: 361, mash: 114, 'roast-potatoes': 126, 'potato-salad': 143,
    coleslaw: 117, couscous: 111, quinoa: 120, roll: 279, peas: 78, 'green-beans': 35, butternut: 40, pumpkin: 20, spinach: 23, cabbage: 23,
    cauliflower: 23, zucchini: 15, eggplant: 35, pepper: 26, onion: 44, kale: 36, asparagus: 22, brussels: 36, mushrooms: 28, beetroot: 65,
    olives: 116, mozzarella: 299, feta: 265, parmesan: 420, 'sour-cream': 198, cream: 340, mayo: 680, oil: 884, ketchup: 101, 'bbq-sauce': 172,
    'soy-sauce': 53, ranch: 430, vinaigrette: 240, pesto: 426, gravy: 53, mustard: 60, hummus: 237, guacamole: 155, salsa: 29, mango: 60, pear: 57,
    pineapple: 50, watermelon: 30, melon: 34, naartjie: 53, peach: 39, kiwi: 61, cherries: 63, plum: 46, papaya: 43, grapefruit: 42, raspberries: 52,
    blackberries: 43, apricot: 48, 'dried-apricots': 241, lychee: 66, guava: 68, pomegranate: 83, figs: 74, raisins: 299, dates: 282, almonds: 579,
    cashews: 553, walnuts: 654, 'trail-mix': 462, 'sunflower-seeds': 582, 'pumpkin-seeds': 574, chia: 486, 'almond-butter': 614, jerky: 410,
    pretzels: 384, 'tortilla-chips': 472, 'rice-cakes': 387, crackers: 455, 'dark-chocolate': 598, 'ice-cream': 221, 'frozen-yoghurt': 159,
    donut: 421, cake: 389, cheesecake: 321, brownie: 405, 'apple-pie': 237, custard: 97, sweets: 396, milkshake: 112, smoothie: 66, 'choc-milk': 76,
    'apple-juice': 46, 'coconut-water': 19, 'diet-cola': 2, soda: 48, 'sports-drink': 26, 'iced-tea': 45, cider: 56, spirits: 231,
    // Meats, fish and beans added in 1.9.3, from the same USDA tables.
    'lean-mince': 193, 'mince-10': 230, 'beef-patty': 270, ribeye: 260, sirloin: 239, 't-bone': 252, 'fillet-steak': 273, flank: 192,
    'roast-beef-joint': 206, 'pot-roast': 251, brisket: 291, 'short-ribs': 471, 'stew-beef': 251, oxtail: 257, 'corned-beef': 250,
    'beef-liver': 175, kidneys: 158, tongue: 284, tripe: 94, 'beef-sausage': 332, 'beef-curry': 113, stroganoff: 150, veal: 158,
    'lamb-mince': 283, 'lamb-leg': 258, 'lamb-shank': 243, 'lamb-shoulder': 337, 'lamb-ribs': 340, goat: 143, venison: 167, ostrich: 155,
    rabbit: 197, duck: 202, 'chicken-mince': 189, 'pork-belly': 404, 'pork-fillet': 147, 'pork-roast': 292, 'pork-mince': 297,
    'pulled-pork': 168, gammon: 165, 'turkey-bacon': 368, salami: 425, pepperoni: 504, chorizo: 341, 'tuna-steak': 130, 'canned-salmon': 138,
    'smoked-salmon': 117, mackerel: 262, trout: 168, kippers: 217, snapper: 128, catfish: 144, swordfish: 172, sole: 86, anchovies: 210,
    calamari: 155, 'fried-calamari': 234, mussels: 109, crab: 115, lobster: 89, crayfish: 143, 'butter-beans': 115, 'white-beans': 139,
    'pinto-beans': 143, 'sugar-beans': 136, 'black-eyed-peas': 116, 'split-peas': 118, 'mung-beans': 105, 'broad-beans': 110, soybeans: 172,
    adzuki: 128, 'pigeon-peas': 121,
  };
  for (const [id, kcal] of Object.entries(reference)) {
    const f = commonById(id);
    if (!f) assert.fail(`missing ${id}`);
    assert.ok(Math.abs(f.kcal - kcal) <= kcal * 0.1, `${id}: ${f.kcal} vs ${kcal} in the tables`);
  }
});

test('searching finds foods by what people call them', () => {
  const find = (term: string) => COMMON_FOODS.filter(f => commonMatches(f, term)).map(f => f.id);
  for (const [term, id] of [['drumstick', 'drumstick'], ['thigh', 'thigh'], ['wings', 'wings'], ['wors', 'boerewors'], ['mielie', 'mielie'], ['naartjie', 'naartjie']] as const)
    assert.ok(find(term).includes(id), `"${term}" should find ${id}`);
  // Every kind of chicken shows up when you type "chicken".
  for (const id of ['chicken-breast', 'chicken', 'drumstick', 'thigh', 'wings', 'fried-chicken', 'nuggets']) assert.ok(find('chicken').includes(id), `"chicken" should find ${id}`);
  // Lots of beef, lamb, pork and beans to pick from.
  for (const [term, least] of [['beef', 15], ['lamb', 6], ['pork', 6], ['beans', 12], ['steak', 6]] as const)
    assert.ok(find(term).length >= least, `"${term}" finds only ${find(term).length} foods`);
  for (const [term, id] of [['ground beef', 'mince'], ['ribeye', 'ribeye'], ['sugar beans', 'sugar-beans'], ['cannellini', 'white-beans'], ['oxtail', 'oxtail']] as const)
    assert.ok(find(term).includes(id), `"${term}" should find ${id}`);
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

// The Predator Energy bug (Dec 2026): the label says 80 kJ per 100 ml (about 19 kcal) and 5 g carbs.
test('Open Food Facts energy: kJ is never read as kcal', () => {
  const product = (nutriments: Record<string, number>) =>
    toProduct({ code: '5060608741991', product_name: 'Purple Rain', quantity: '500ml', nutriments })!.per100;
  // Only the general "energy" field (always kJ in Open Food Facts) + carbs.
  assert.equal(product({ energy_100g: 80, carbohydrates_100g: 5 }).kcal, 19);
  // Only kJ, nothing else known.
  assert.equal(product({ 'energy-kj_100g': 80 }).kcal, 19);
  // 80 typed into the database's kcal box, but carbs 5, protein 0, fat 0 say it's really kJ.
  assert.equal(product({ 'energy-kcal_100g': 80, carbohydrates_100g: 5, proteins_100g: 0, fat_100g: 0 }).kcal, 19);
  // A normal product with the right kcal stays as it is.
  const oats = product({ 'energy-kcal_100g': 389, 'energy-kj_100g': 1628, proteins_100g: 13, carbohydrates_100g: 60, fat_100g: 7 });
  assert.deepEqual(oats, { kcal: 389, protein: 13, carbs: 60, fat: 7 });
  // Missing carbs: shown as missing (so the app asks for them), never quietly as 0.
  const noCarbs = product({ 'energy-kcal_100g': 19, proteins_100g: 0, fat_100g: 0 });
  assert.equal(noCarbs.carbs, undefined);
  assert.deepEqual(missingMacros(noCarbs), ['carbs']);
  assert.deepEqual(missingMacros(oats), []);
  // Nothing at all (like the real Predator entry): energy unknown, so the person is asked to type it.
  assert.equal(product({}).kcal, undefined);
  assert.deepEqual(missingMacros(product({})), ['protein', 'carbs', 'fat']);
});

test('energy typed from a label is checked against protein, carbs and fat', () => {
  const predator = { protein: 0, carbs: 5, fat: 0 };
  // The label's 80 kJ typed into the kcal box: caught, and the right kcal is offered.
  const c = checkTypedEnergy(80, 'kcal', predator);
  assert.equal(c.kind, 'looksKj');
  assert.equal(Math.round((c as { kcal: number }).kcal), 19);
  // Typed in the kJ box: fine.
  assert.equal(checkTypedEnergy(80, 'kJ', predator).kind, 'ok');
  // kcal typed into the kJ box (e.g. 389 for oats): caught the other way round.
  const oats = { protein: 13, carbs: 60, fat: 7 };
  assert.equal(checkTypedEnergy(389, 'kcal', oats).kind, 'ok');
  assert.equal(checkTypedEnergy(1628, 'kJ', oats).kind, 'ok');
  const k = checkTypedEnergy(389, 'kJ', oats);
  assert.equal(k.kind, 'looksKcal');
  assert.equal(Math.round((k as { kcal: number }).kcal), 389);
  // Doesn't fit either way: a "check the label" hint.
  assert.equal(checkTypedEnergy(900, 'kcal', oats).kind, 'mismatch');
  // Can't check without all three.
  assert.equal(checkTypedEnergy(80, 'kcal', { protein: 0, fat: 0 }).kind, 'unknown');
  assert.equal(checkTypedEnergy(undefined, 'kcal', predator).kind, 'unknown');
  // Water: 0 is fine.
  assert.equal(checkTypedEnergy(0, 'kcal', { protein: 0, carbs: 0, fat: 0 }).kind, 'ok');
});

test('no two foods answer to the same name ("say what you ate" picks the right one)', () => {
  const owner = new Map<string, string>();
  for (const f of COMMON_FOODS)
    for (const w of f.words) {
      assert.ok(!owner.has(w), `"${w}" is used by both ${owner.get(w)} and ${f.id}`);
      owner.set(w, f.id);
    }
});

test('southern African foods are suggested only there; everyone can still search for them', () => {
  const pap = commonById('pap')!;
  assert.equal(suggestFor(pap, 'ZA'), true);
  assert.equal(suggestFor(pap, 'NA'), true);
  assert.equal(suggestFor(pap, 'US'), false);
  assert.equal(suggestFor(commonById('egg')!, 'US'), true);
  assert.ok(COMMON_FOODS.filter(f => commonMatches(f, 'pap')).some(f => f.id === 'pap'));
  assert.equal(commonById('energy-drink'), undefined); // too vague to be useful: scan the can instead
});

test('the more foods (USDA FoodData Central) have believable numbers that add up', () => {
  assert.ok(MORE_FOODS.length > 1000);
  const ids = new Set(COMMON_FOODS.map(f => f.id));
  const names = new Set(COMMON_FOODS.map(f => f.name.toLowerCase()));
  for (const f of MORE_FOODS) {
    // Meal plans keep foods by id, and the search lists them by name: both must be one food only.
    assert.ok(!ids.has(f.id), `two foods called ${f.id}`);
    ids.add(f.id);
    assert.ok(!names.has(f.name.toLowerCase()), `two foods named "${f.name}"`);
    names.add(f.name.toLowerCase());
    assert.ok(f.g > 0 && f.g <= 500, `${f.name}: portion ${f.g}`);
    assert.match(f.portion, /^[\d½¼¾⅓⅔]/, `${f.name}: the portion "${f.portion}" doesn't say how much`);
    assert.ok(f.unit === 'g' || f.unit === 'ml', `${f.name}: unit ${f.unit}`);
    assert.ok(f.kcal >= 0 && f.kcal <= 900, `${f.name}: ${f.kcal} kcal per 100`);
    assert.ok(f.protein >= 0 && f.carbs >= 0 && f.fat >= 0, `${f.name}: less than nothing`);
    assert.ok(f.protein + f.carbs + f.fat <= 101, `${f.name}: more than 100 g of nutrients in 100`);
    assert.ok(f.protein * 4 <= f.kcal + 5, `${f.name}: protein (${f.protein} g) is more energy than the food (${f.kcal} kcal)`);
    // 4 kcal per gram of protein and carbs, 9 per gram of fat, 7 per gram of alcohol.
    const sum = f.protein * 4 + f.carbs * 4 + f.fat * 9 + (f.alcohol ?? 0) * 7;
    assert.ok(Math.abs(sum - f.kcal) <= Math.max(10, f.kcal * 0.15), `${f.name}: ${sum.toFixed(0)} kcal from nutrients vs ${f.kcal}`);
    // Only found by searching: never suggested for a meal.
    assert.equal(f.when, '', `${f.name} is suggested`);
  }
  // No foods too vague to be right: a generic energy drink (a cocktail made with one is fine), alcohol-free
  // beer or wine, sugar-free sweets or chocolate. They differ a lot from brand to brand: scan the label.
  assert.ok(!MORE_FOODS.some(f => /^energy drinks?\b|alcohol-free (beer|wine)|sugar.?free/i.test(f.name)));
});

test('searching finds the right food first, however it is said', () => {
  const first = (q: string) => findFoods(q)[0]?.id;
  assert.equal(first('chicken thigh'), 'thigh');
  assert.ok(findFoods('chicken thigh').some(f => f.id === 's5096'), 'raw skinless thigh, from the more foods');
  assert.equal(first('thigh chicken'), 'thigh', 'words in any order');
  assert.equal(first('eggs'), 'egg', 'plurals');
  assert.equal(first('strawberries'), 'strawberries');
  // The same food has other names around the world.
  assert.equal(first('ground beef'), 'mince');
  assert.equal(first('courgette'), 'zucchini');
  assert.equal(first('zucchini'), 'zucchini');
  // A latte is mostly milk: it's its own food, not "coffee with milk".
  assert.equal(findFoods('latte')[0].name, 'Latte');
  assert.equal(findFoods('cappuccino')[0].name, 'Cappuccino');
  assert.equal(findFoods('eclair')[0].name, 'Éclair', 'accents are not needed');
  assert.equal(findFoods('pina colada')[0].name, 'Piña colada');
  assert.deepEqual(findFoods('x'), [], 'one letter is too little to search for');
  // The everyday foods come first, then the more foods (short names first).
  const chicken = findFoods('chicken', 60).map(f => COMMON_FOODS.includes(f));
  const more = chicken.indexOf(false);
  assert.ok(chicken[0] && more > 0 && !chicken.slice(more).includes(true));
  assert.ok(findFoods('chicken', 60, false).every(f => MORE_FOODS.includes(f)), 'only the more foods when asked');
  assert.equal(commonById('s5096')?.name, 'Chicken thigh, raw (skinless)');
});

test('"say what you ate" knows the more foods too, and the everyday foods still win', () => {
  const said = understand('a latte, a cheeseburger and two egg whites', [], []);
  assert.deepEqual(
    said.found.map(f => [f.name, f.count]),
    [['Latte', 1], ['Cheeseburger', 1], ['Egg white', 2]],
  );
  assert.deepEqual(said.notFound, []);
  const latte = said.found[0];
  assert.equal(latte.kcal, commonToFood(findFoods('latte')[0]).kcal);
  const eggs = understand('two eggs and a slice of toast', [], []);
  assert.deepEqual(eggs.found.map(f => f.key.split('#')[0]), ['common:egg', 'common:toast']);
});
