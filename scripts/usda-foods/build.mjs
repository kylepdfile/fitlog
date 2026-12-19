// Turns the picked USDA foods (keep.json from gen.mjs + SR_PICKS) into src/food/more.ts:
// a default portion, the unit (g or ml) and the values per 100 g (or 100 ml).
// Usage: node build.mjs <path to src/food/more.ts>
import fs from 'node:fs';
import { SR_PICKS } from './picks.mjs';

const out = process.argv[2];
const keep = JSON.parse(fs.readFileSync('keep.json', 'utf8'));
const all = JSON.parse(fs.readFileSync('all.json', 'utf8'));

// Drinks (and soups) are measured in ml.
const DRINK_CAT =
  /^(Apple juice|Beer|Citrus juice|Coffee|Diet soft drinks|Diet sport and energy drinks|Flavored milk, .*|Flavored or carbonated water|Fruit drinks|Liquor and cocktails|Milk shakes and other dairy drinks|Milk, (lowfat|nonfat|reduced fat|whole)|Other diet drinks|Other fruit juice|Plant-based milk|Smoothies and grain drinks|Soft drinks|Tea|Vegetable juice|Wine|Soups, broth-based|Soups, cream-based|Ramen and Asian broth-based soups)$/;
const NOT_DRINK = /^(Condensed milk|Jelly shot)/;
const SPOON_CAT =
  /^(Salad dressings and vegetable oils|Mustard and other condiments|Soy-based condiments|Tomato-based condiments|Jams, syrups, toppings|Sugars and honey|Mayonnaise|Dips, gravies, other sauces|Butter and animal fats|Cream cheese, sour cream, whipped cream|Cream and cream substitutes|Pasta sauces, tomato-based)$/;

// Portions that can't be a default (tested on the cleaned label, so "(12 fl oz)" in brackets is fine).
const BAD = /Quantity not specified|\boz\b|ounce|cubic inch|surface inch|Guideline amount|\blb\b|pound|school|calorie package|\bNFS\b.*container|^1 (drop|dash|pinch)\b/i;
const COUNT =
  /^1 (piece|slice|sandwich|burger|taco|burrito|egg|patty|link|fillet|steak|breast|thigh|drumstick|wing|roll|bun|bar|cookie|muffin|doughnut|pancake|waffle|crepe|tortilla|cone|bagel|biscuit|scone|quiche|empanada|samosa|nugget|shishkabob|chop|cupcake|individual pie|fruit|whole|wedge|stick|cracker|pouch|item|individual container|package|packet|serving|square|ball|tamale|enchilada|pupusa|sausage|frank|hot dog|corn dog|pretzel|pie|quesadilla|chimichanga|gordita|taquito|fajita|wrap|sushi|roll|dumpling|egg roll|spring roll|bao|bowl|order|kebab|skewer|meatball|loaf|tart|turnover|calzone|croissant|danish|brownie|bun|leg|head|ear|cob|clove|leaf|stalk|spear|floret|nut|shell|tube|bottle|can|cup cake|bun-size|pastry|drummette)/i;
const FRUIT_CAT = /Apples|Bananas|Berries|Blueberries|Citrus|Grapes|Melons|Mango|Peaches|Pears|Pineapple|Strawberries|Other fruits/;

const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const singular = w => w.replace(/(ch|sh|x|ss)es$/, '$1').replace(/([^s])s$/, '$1');

// Hand-picked portions where USDA has no sensible one: [label, amount in g (or ml)].
const PORTION_FIX = {
  'Condensed milk, sweetened': ['1 tablespoon', 19],
  'Yoghurt parfait with fruit': ['1 serving', 150],
  'Dulce de leche (caramel)': ['1 tablespoon', 19],
  Brie: ['1 slice', 21],
  'Chicken skin': ['1 serving', 30],
  'Chicken feet': ['1 foot', 35],
  'Sardines, canned in oil': ['1 can', 75],
  'Prawn toast': ['1 piece', 24],
  'Cheeseburger slider (mini burger)': ['1 slider', 80],
  'Pig in a blanket (sausage in pastry)': ['1 piece', 85],
  'Almond paste': ['1 tablespoon', 14],
  'Sesame seeds': ['1 tablespoon', 8],
  'Flaxseed (linseed)': ['1 tablespoon', 10],
  'Cookie dough, raw': ['1 tablespoon', 16],
  'Chocolate-coated wafer bar': ['1 bar', 45],
  'Custard slice (cream-filled puff pastry)': ['1 slice', 85],
  'Flatbread crackers': ['1 cracker', 10],
  'Sticky rice cake (mochi)': ['1 piece', 28],
  'Sausage roll (meat-filled pastry)': ['1 roll', 85],
  'Lemon juice': ['1 tablespoon', 15],
  'Tamarind pulp': ['1 tablespoon', 15],
  'Potato skins': ['1 skin', 35],
  'Loaded potato skins (cheese and bacon)': ['1 skin', 45],
  Fennel: ['1 bulb', 235],
  'Jalapeño poppers': ['1 popper', 25],
  'Ice lolly (ice pop)': ['1 lolly', 50],
  // USDA's "scoop" of these is 120-160 g, about two normal scoops: half a cup instead
  'Ice cream, light (reduced fat)': ['½ cup', 68],
  Gelato: ['½ cup', 88],
  Sorbet: ['½ cup', 100],
  'Ice cream cake': ['1 slice', 100],
  'Mushrooms, fried in butter or oil': ['½ cup', 80],
  'Cream liqueur': ['1 shot', 45],
  'Coffee liqueur': ['1 shot', 45],
  Sprinkles: ['1 teaspoon', 4],
  Garlic: ['1 clove', 3],
  // USDA's "piece, any size" of these is 175-200 g; its iced vanilla and chocolate cakes are 115 g
  'Banana cake': ['1 slice', 115],
  'Black Forest cake': ['1 slice', 115],
  'Carrot cake': ['1 slice', 115],
  'Coconut cake': ['1 slice', 115],
  'Lemon cake': ['1 slice', 115],
  'Marble cake': ['1 slice', 115],
  'Red velvet cake': ['1 slice', 115],
  'Strawberry cake': ['1 slice', 115],
  'Tres leches cake': ['1 slice', 115],
  'Cheesecake with fruit topping': ['1 slice', 115],
  'Chocolate cheesecake': ['1 slice', 115],
  'Mackerel, canned': ['100 g', 100],
  'Feta cheese': ['¼ cup, crumbled', 38],
  'Goat cheese': ['¼ cup, crumbled', 35],
  'Whipped cream': ['2 tablespoons', 5],
  'Polish sausage (kielbasa)': ['1 sausage', 75],
  'Garden salad (lettuce, tomato, carrot), no dressing': ['1 side salad', 94],
  Jicama: ['1 cup', 130],
  'Lotus root, cooked': ['1 cup', 125],
  'Onions, fried': ['½ cup', 108],
  'Cranberry sauce': ['2 tablespoons', 35],
  'Swede (rutabaga), cooked': ['1 cup', 175],
  'Peaches, canned in syrup': ['½ cup', 125],
  'Peaches, canned in juice': ['½ cup', 123],
  'Pears, canned in syrup': ['½ cup', 125],
  'Pears, canned in juice': ['½ cup', 123],
  'Coconut milk (canned, for cooking)': ['100 ml', 100],
  'Evaporated milk': ['2 tablespoons', 30],
  'Graham crackers': ['1 cracker', 15],
  'Deviled eggs': ['1 half', 30],
  'Rice wine (sake)': ['1 small glass', 150],
  'Puff pastry, baked': ['1 pastry case', 47],
  Natto: ['1 pack', 45],
  'Kidney, cooked': ['1 cup', 140],
  'Stackable crisps (restructured potato chips)': ['1 serving (16 crisps)', 28],
  'Mashed potato with gravy': ['1 cup', 250],
};

function label(raw) {
  let s = raw
    .replace(/\s*\(.*?\)/g, '')
    .replace(/, (NFS|any size)$/i, '')
    .replace(/ or \d+" submarine/, '')
    .replace(/\bindividual container\b/, 'small tub')
    .replace(/^1 piece\/slice\b/, '1 piece')
    .replace(/^1 piece, (small|medium|large|extra-large) pizza$/, '1 slice ($1 pizza)')
    .replace(/^1 bun-size or griller link$/, '1 sausage')
    .replace(/^1 small\/regular\b/, '1 regular')
    .replace(/^1 regular\/large\b/, '1 large')
    .replace(/^1 small\/individual\b/, '1 small')
    .replace(/\//g, ' or ')
    .trim();
  s = s
    .replace(/^1 (regular|medium) fillet$/, '1 fillet')
    .replace(/^1 medium or regular or sandwich size roll$/, '1 roll')
    .replace(/^1 (regular or small|regular|small) piece or slice\b.*$/, '1 slice')
    .replace(/^1 large piece or slice\b.*$/, '1 large slice')
    .replace(/^1 snack size or pouch or regular size$/, '1 pack')
    .replace(/^1 stick or twist$/, '1 doughnut')
    .replace(/^1 large round Moon Cake$/, '1 mooncake')
    .replace(/^1 medium paper$/, '1 sheet')
    .replace(/^1 patty shell$/, '1 pastry case')
    .replace(/^1 large or jumbo shrimp$/, '1 large prawn')
    .replace(/^1 medium (fast food )?order$/, '1 medium portion')
    .replace(/^1 regular microwave bag$/, '1 microwave bag')
    .replace(/^1 medium roll-up cookie$/, '1 cookie')
    .replace(/^1 medium wedge or slice$/, '1 wedge')
    .replace(/^1 (medium or regular|regular|medium) slice$/, '1 slice')
    .replace(/^1 slice, round$/, '1 slice')
    .replace(/^1 shishkabob$/, '1 kebab')
    .replace(/^1 cup, (pieces|coarse grain)$/, '1 cup')
    .replace(/^1 standard can$/, '1 can')
    .replace(/^1 (sicle|single stick)$/, '1 lolly')
    .replace(/^1 (small or medium|small) single serving bag$/, '1 small bag')
    .replace(/^1 (medium|large) single serving bag$/, '1 $1 bag')
    .replace(/^1 medium, raw, yields$/, '1 medium potato')
    .replace(/^(1 packet), dry, yields$/, '$1')
    .replace(/ of (turkey|chicken)\b/, '')
    .replace(/ with .*$/, '')
    .replace(/^1 (?!can\b|bottle\b)(\w+) or \w+$/, '1 $1');
  return s;
}

// Portions that read badly as a default: only used when nothing better is there.
function weak(x, f, unit) {
  const l = x.label, name = fold(f.name);
  if (/whole fish|cracker-size|miniature|cocktail|bite size|yields|^1 (leaf|head|cannelloni|egg jumbo)\b/.test(l)) return true;
  // A can or jar of solid food is a pack, not a portion (a can of a drink is fine).
  if (unit === 'g' && /^1 (small |medium |large |regular )?(can|jar|box|carton)$/.test(l)) return true;
  if (/^1 package$/.test(l) && x.g > 100) return true;
  if (/slice\/chunk/.test(x.raw)) return true;
  if (/\(1 slice bread\)/.test(x.raw)) return true; // an open sandwich
  if (/^1 (small|medium|large|extra-large|personal size) pizza$/.test(l)) return true;
  if (/^1 whole$/.test(l) && x.g > 250) return true;
  if (/^1 slice of (turkey|chicken)/.test(x.raw)) return true;
  if (/cupcake/.test(l) && !/cupcake/.test(name)) return true;
  if (/^1 (nugget|stick)$/.test(l) && !name.includes(l.slice(2))) return true;
  if (/^1 piece$/.test(l) && (x.g < 3 || (x.g < 10 && !/Candy/.test(f.cat)) || (/Pasta/.test(f.cat) && x.g < 50))) return true;
  return false;
}

// "1 cheeseburger" for a cheeseburger, "1 paratha" for a paratha: the food's own unit.
const NOT_UNIT = /^(pizza|loaf|jar|package|box|bag|bottle|can|carton|container|tub|head|whole|block|cup|serving|piece|slice|small|medium|large|regular|item)$/;
function named(list, f) {
  const n = ' ' + fold(f.name).replace(/[^a-z]+/g, ' ') + ' ';
  return list.find(x => {
    const m = /^1 (?:(?:medium|regular) )?([a-z][a-z' -]*)$/.exec(fold(x.label));
    if (!m || NOT_UNIT.test(m[1])) return false;
    const w = m[1];
    if (x.g < 5 || (/cake$/.test(w) && x.g > 150)) return false;
    return n.includes(' ' + w + ' ') || n.includes(' ' + w + 's ') || n.includes(' ' + w + 'es ');
  });
}

function portionFor(f, unit) {
  const fix = PORTION_FIX[f.name];
  if (fix) return unit === 'ml' ? { label: fix[0], ml: fix[1] } : { label: fix[0], g: fix[1] };
  const all = f.portions
    .filter(x => x.raw && x.g > 0 && x.g <= 500)
    .map(x => ({ raw: x.raw, g: x.g, label: label(x.raw) }))
    .filter(x => !BAD.test(x.label) && !/[A-Z]/.test(x.label));
  const strong = all.filter(x => !weak(x, f, unit));
  const re = r => list => list.find(x => r.test(x.raw));
  const tries = [];
  if (unit === 'ml') {
    // Of several cans or bottles, the one nearest a normal 355 ml can.
    const can = list => list.filter(x => /^1 (can|bottle)\b/.test(x.raw)).sort((a, b) => Math.abs(a.g - 355) - Math.abs(b.g - 355))[0];
    tries.push(re(/^1 glass/), can, re(/^1 drink/), re(/^1 (shot|jigger)/), re(/^1 espresso cup/), ...(f.cat === 'Coffee' ? [re(/^1 small\b/)] : []), re(/^1 cup/), re(/^1 small\b/), re(/^1 (medium|regular)\b/), re(/^1 item/));
  } else {
    const cupPart = (part, l) => () => {
      const cup = f.portions.find(x => /^1 cup\b/.test(x.raw));
      return cup ? { label: l, g: cup.g * part } : undefined;
    };
    if (f.cat === 'Pasta sauces, tomato-based' || /^Alfredo/.test(f.name)) tries.push(cupPart(1 / 2, '½ cup'));
    if (SPOON_CAT.test(f.cat) && /gravy|^White sauce/i.test(f.name)) tries.push(cupPart(1 / 4, '¼ cup'));
    if (SPOON_CAT.test(f.cat)) tries.push(re(/^1 tablespoon/), re(/^1 teaspoon/), re(/^1 (packet|pat)\b/));
    if (/Ice cream/.test(f.cat)) tries.push(re(/^1 (bar|sandwich|cone|sundae|individual container)\b/), re(/^1 scoop/));
    if (/Nuts and seeds/.test(f.cat)) {
      if (/butter|paste|Tahini|seed/i.test(f.name)) tries.push(re(/^1 tablespoon/));
      else return { label: '1 handful', g: 30 };
    }
    if (/Potato chips|Tortilla, corn, other chips|Pretzels/.test(f.cat)) tries.push(re(/^1 (small|small or medium) single serving bag/), re(/^1 (snack size|small)/));
    if (f.cat === 'Candy containing chocolate') tries.push(re(/^1 bar\b/), re(/^1 pouch\/regular size/));
    if (/Candy/.test(f.cat)) tries.push(re(/^1 bar\b/), re(/^1 (fun|snack) size/), re(/^1 piece/));
    tries.push(re(/^1 (small\/regular |regular |medium )?fillet\b/));
    if (FRUIT_CAT.test(f.cat)) tries.push(re(/^1 (medium |small |regular )?fruit\b/));
    tries.push(list => named(list, f));
    if (f.cat === 'Dried fruits') tries.push(() => ({ label: '1 handful', g: 30 }));
    tries.push(re(/^1 (medium|regular|small\/regular)\b(?! (ice cream cup|drink))/), re(COUNT));
    if (SPOON_CAT.test(f.cat)) {
      // No spoon listed: a tablespoon is half a fl oz, or 1/16 of a cup.
      tries.push(() => {
        const oz = f.portions.find(x => /^1 fl oz\b/.test(x.raw));
        const cup = f.portions.find(x => /^1 cup\b/.test(x.raw));
        const g = oz ? oz.g / 2 : cup ? cup.g / 16 : 0;
        return g > 0 ? { label: '1 tablespoon', g } : undefined;
      });
    }
    tries.push(re(/^1 (small|large)\b/), re(/^1 cup\b/), re(/^1 tablespoon/));
  }
  for (const list of [strong, all]) {
    for (const t of tries) {
      const hit = t(list);
      if (!hit) continue;
      const l = hit.label;
      // A cup of something very rich (nuts, granola) is too much as a normal portion.
      if (/^1 cup/.test(l) && (hit.g * f.kcal) / 100 > 800) continue;
      return tidy(f, unit, { label: l, g: hit.g });
    }
  }
  if (unit === 'ml') {
    // Juices often only list fl oz: a glass is 250 ml.
    if (/Soups|Ramen/.test(f.cat)) return { label: '1 bowl', ml: 250 };
    return { label: '1 glass', ml: 250 };
  }
  return { label: '100 g', g: 100 };
}

const NOUNS = [
  [/\bsub roll\b/, 'roll'], [/\btaco shell\b/, 'taco shell'], [/\bcorn dog\b/, 'corn dog'], [/\bcinnamon roll\b/, 'cinnamon roll'],
  [/\bsandwich/, 'sandwich'], [/\bcheesesteak/, 'sandwich'], [/\bsub\b/, 'sub'], [/\bburritos?\b/, 'burrito'], [/\btacos?\b/, 'taco'],
  [/\bwraps?\b/, 'wrap'], [/\bbiscuits?\b/, 'biscuit'], [/\bmuffins?\b/, 'muffin'], [/\bcroissants?\b/, 'croissant'], [/\bbagels?\b/, 'bagel'],
  [/\bscones?\b/, 'scone'], [/\bchurros?\b/, 'churro'], [/\bbuns?\b/, 'bun'], [/\brolls?\b/, 'roll'], [/\btortillas?\b/, 'tortilla'],
  [/\bsteak\b/, 'steak'], [/\bchops?\b/, 'chop'], [/\bsausages?\b/, 'sausage'], [/\bcookies?\b/, 'cookie'], [/\bbrownies?\b/, 'brownie'],
  [/\bblondie\b/, 'blondie'], [/\bshortbread\b/, 'biscuit'], [/\bwafers?\b/, 'wafer'], [/\bpastry\b/, 'pastry'], [/\bdosa\b/, 'dosa'],
  [/\bpotato(es)?\b/, 'potato'], [/\bspanakopita\b/, 'piece'], [/\bpan dulce\b/, 'bun'], [/\bempanadas?\b/, 'empanada'], [/\bsamosas?\b/, 'samosa'], [/\bpretzels?\b/, 'pretzel'], [/\bgherkins?\b/, 'gherkin'],
];
const HOT = /hot|coffee|tea\b|latte|cappuccino|mocha|chai|cocoa|eggnog|toddy/i;
function tidy(f, unit, p) {
  const name = f.name;
  if (p.label === '1 whole') {
    const head = name.split(/[,(]/)[0].trim().toLowerCase().split(' ');
    head.push(singular(head.pop()));
    p.label = '1 ' + head.join(' ');
  }
  if (p.label === '1 egg' && /^(Omelette|Scrambled eggs)/.test(name)) p = { label: '2 eggs', g: p.g * 2 };
  if (p.label === '1 egg white' && /^Egg white(s, scrambled| omelette)/.test(name)) p = { label: '2 egg whites', g: p.g * 2 };
  if (/^1 item\b/.test(p.label)) p.label = p.g < 60 ? '1 piece' : '1 serving';
  if (/^1 (regular )?sandwich$/.test(p.label)) {
    p.label = /cookie/i.test(name) ? '1 cookie' : /cracker/i.test(name) ? '1 cracker' : /burger|slider/i.test(name) ? '1 burger'
      : /hot dog|chili dog/i.test(name) ? '1 hot dog' : /\bwrap\b/i.test(name) ? '1 wrap' : '1 sandwich';
  }
  if (p.label === '1 pouch or regular size') p.label = /^(Milk|Dark|White) chocolate|^Chocolate (bar|with|, sugar)/.test(name) ? '1 bar' : '1 pack';
  const size = unit === 'g' && /^1 (regular|medium|large|small)$/.exec(p.label);
  if (size) {
    const head = fold(name).replace(/\s*\(.*?\)/g, '').replace(/,? with .*$/, '');
    const hit = NOUNS.find(([r]) => r.test(head));
    if (hit) p.label = size[1] === 'regular' ? '1 ' + hit[1] : `1 ${size[1]} ${hit[1]}`;
  }
  if (p.label === '1 drummette') p.label = '1 wing';
  if (p.label === '1 small tub' && p.g < 30) p.label = '1 small pot';
  if (p.label === '1 egg roll' && /^Spring roll/.test(name)) p.label = '1 spring roll';
  if (unit === 'ml' && p.label === '1 cup') {
    if (/Soups|Ramen/.test(f.cat)) return { label: '1 bowl', ml: 250 };
    if (!HOT.test(name) && !/Coffee|Tea/.test(f.cat)) return { label: '1 glass', ml: 250 };
  }
  return p;
}

// g per ml, from the weight of 1 fl oz or 1 cup.
function density(f) {
  const oz = f.portions.find(x => /^1 fl oz$/.test(x.raw));
  if (oz) return oz.g / 29.5735;
  const cup = f.portions.find(x => /^1 cup\b/.test(x.raw));
  if (cup) return cup.g / 236.6;
  return 1;
}

const r1 = v => Math.round(v * 10) / 10;
const rows = [];
const problems = [];
const taken = new Set();
function add(id, name, portion, amount, unit, per100g, dens = 1) {
  // One USDA food can become two (scrambled eggs and omelette): the second gets "b".
  for (const extra of ['', 'b', 'c', 'd']) {
    if (!taken.has(id + extra)) {
      id += extra;
      break;
    }
  }
  taken.add(id);
  const m = unit === 'ml' ? dens : 1;
  // Pure fats: 900 kcal is the most there can be (lard is listed at 902).
  const kcal = Math.min(900, Math.round(per100g.kcal * m));
  const p = r1(per100g.p * m), c = r1(per100g.c * m), fat = r1(per100g.f * m), alc = r1((per100g.alc || 0) * m);
  const fromMacros = 4 * p + 4 * c + 9 * fat + 7 * alc;
  if (!(kcal >= 0 && kcal <= 900)) problems.push(`${name}: kcal ${kcal}`);
  if (p * 4 > kcal + 5) problems.push(`${name}: protein ${p} vs ${kcal} kcal`);
  if (p + c + fat > 101) problems.push(`${name}: macros add to ${p + c + fat} g`);
  if (Math.abs(fromMacros - kcal) > Math.max(10, kcal * 0.15)) problems.push(`${name}: ${kcal} kcal but macros make ${Math.round(fromMacros)} (p${p} c${c} f${fat} alc${alc})`);
  if (!(amount > 0 && amount <= 500)) problems.push(`${name}: portion ${amount}`);
  rows.push([id, name, portion, Math.round(amount), kcal, p, c, fat, unit, alc]);
}

for (const f of keep) {
  const unit = DRINK_CAT.test(f.cat) && !NOT_DRINK.test(f.name) ? 'ml' : 'g';
  const dens = unit === 'ml' ? Math.min(1.3, Math.max(0.8, density(f))) : 1;
  const por = portionFor(f, unit);
  // USDA weighs drinks in grams: turn that into ml.
  const amount = por.ml ?? (unit === 'ml' ? por.g / dens : por.g);
  add('f' + f.code, f.name, por.label, amount, unit, f, dens);
}
const sr = new Map(all.filter(f => f.src === 'sr').map(f => [String(f.code ?? f.id), f]));
for (const [ndb, name, portion, g] of SR_PICKS) {
  const f = sr.get(String(ndb));
  if (!f) {
    problems.push(`SR ${ndb} not found`);
    continue;
  }
  add('s' + ndb, name, portion, g, 'g', f);
}

// Same name twice? Same id twice?
const ids = new Set(), names = new Set();
for (const r of rows) {
  if (ids.has(r[0])) problems.push('id twice: ' + r[0]);
  if (names.has(r[1].toLowerCase())) problems.push('name twice: ' + r[1]);
  ids.add(r[0]);
  names.add(r[1].toLowerCase());
}

console.log('foods', rows.length, 'problems', problems.length);
for (const p of problems) console.log('  ' + p);
fs.writeFileSync('rows.json', JSON.stringify(rows));
if (out) {
  const q = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  const line = r => {
    const [id, name, portion, g, kcal, p, c, fat, unit, alc] = r;
    const tail = alc ? `, '${unit}', ${alc}` : unit === 'ml' ? `, 'ml'` : '';
    return `  [${q(id)}, ${q(name)}, ${q(portion)}, ${g}, ${kcal}, ${p}, ${c}, ${fat}${tail}],`;
  };
  const text = `// More foods for search, from USDA FoodData Central (FNDDS 2021-2023 and SR Legacy; public domain).
// Made by scripts/usda-foods (node build.mjs) - don't edit by hand; change the rules there and build again.
// [id, name, portion, amount in the portion, kcal, protein, carbs, fat, unit, alcohol] - values per 100 g (or 100 ml).
// Ids never change: meal plans keep them.

export type MoreRow = [id: string, name: string, portion: string, g: number, kcal: number, protein: number, carbs: number, fat: number, unit?: 'g' | 'ml', alcohol?: number];

// prettier-ignore
export const MORE_ROWS: MoreRow[] = [
${rows.map(line).join('\n')}
];
`;
  fs.writeFileSync(out, text);
  console.log('wrote', out, Math.round(text.length / 1024), 'KB');
}
