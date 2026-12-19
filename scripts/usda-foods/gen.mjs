// Picks everyday foods out of FNDDS, cleans the names, drops near-duplicates.
import fs from 'node:fs';
import { DROP, NAMES, ONLY_NAMED, RENAME } from './rules.mjs';
import './rules2.mjs';
import './rules3.mjs';
import './rules4.mjs';
import './rules5.mjs';
import './rules6.mjs';
import './rules7.mjs';
import './rules8.mjs';
import './rules9.mjs';
import { DROP_FINAL, RENAME_FINAL } from './rules10.mjs';

const all = JSON.parse(fs.readFileSync('all.json', 'utf8'));
const fndds = all.filter(f => f.src === 'fndds');

const EXCLUDE_CAT = /^(Formula|Baby|Human milk|Tap water|Bottled water|Baby water|Enhanced water|Sugar substitutes|Not included in a food category)/;
const EXCLUDE_NAME =
  /;|\bNFS\b|\bas ingredient\b|for use (with|on)|school|toddler|infant|\bstage\b|enfamil|similac|gerber|nesquik|\bnido\b|pediasure|hamburger helper|easy mac|pre-cooked|precooked|coating not eaten|with sauce, skin|grilled with sauce|with marinade|margarine|animal fat or meat drippings|cooking spray|\((Burger King|McDonalds|Slim Fast|Muscle Milk|Ritz|Doritos|Carnation[^)]*|Monster|Triscuit|Wheat Thins|Fritos|Sunny D|Mountain Dew[^)]*|No Fear[^)]*|NOS|Red Bull|Rockstar|Vault|General Mills[^)]*|Kellogg[^)]*|Kashi[^)]*|KIND[^)]*|Quaker[^)]*|Balance[^)]*|Clif[^)]*|PowerBar|Snickers[^)]*|South Beach[^)]*|Tiger's[^)]*|Zone Perfect[^)]*|Teddy[^)]*|Cheez-It|Goldfish|Cheetos|Sun Chips|Chex Mix|Capri Sun|Boost[^)]*|Ensure[^)]*|Glucerna|EAS[^)]*|Herbalife|Isopure|Full Throttle|SoBe[^)]*|Ocean Spray[^)]*|XS[^)]*|Gatorade[^)]*|Powerade[^)]*)\)|Spaghettio/i;

// Phrases that are only about added fat or form: foods that differ only by these are one family.
const FAT = [
  [/, fat added, NS as to fat type/, 'fatNS'],
  [/, fat added, made with oil|, made with oil|, cooked with oil|, fat added, cooked with oil| cooked with oil/, 'oil'],
  [/, made with butter|, cooked with butter| cooked with butter/, 'butter'],
  [/, fat added/, 'fatNS'],
  [/, no added fat|, fat not added in cooking| no added fat|, no fat added/, 'none'],
];
const FORM = [
  [/, from fresh|, fresh(?=,|$)/, 'fresh'],
  [/, from frozen|, frozen(?=,|$)/, 'frozen'],
  [/, from canned|, canned(?=,|$)/, 'canned'],
];

function parts(name) {
  let rest = name;
  let fat = null;
  let form = null;
  for (const [re, k] of FAT)
    if (re.test(rest)) {
      fat = k;
      rest = rest.replace(re, '');
      break;
    }
  for (const [re, k] of FORM)
    if (re.test(rest)) {
      form = k;
      rest = rest.replace(re, '');
      break;
    }
  return { rest, fat, form };
}

function clean(name) {
  let n = name;
  const R = [
    [/"([^"]+)"/g, '$1'],
    [/baked, broiled, or roasted/g, 'roasted'],
    [/baked or broiled/g, 'baked'],
    [/grilled without sauce/g, 'grilled'],
    [/\bsauteed\b/g, 'pan-fried'],
    [/fried, coated/g, 'fried, breaded'],
    [/baked, coated/g, 'baked, breaded'],
    [/, coated\b/g, ', breaded'],
    [/prepared skinless, coating eaten/g, 'skinless'],
    [/skin \/ coating eaten/g, 'with skin'],
    [/skin not eaten/g, 'no skin'],
    [/skin eaten/g, 'with skin'],
    [/, from raw\b/g, ''],
    [/, from other sources/g, ''],
    [/,? from fast food \/ restaurant/g, ' (fast food)'],
    [/, from fast food/g, ' (fast food)'],
    [/, from restaurant/g, ' (restaurant)'],
    [/,? made from home recipe|, home recipe|, homemade/g, ', homemade'],
    [/, from dried/g, ', cooked from dry'],
    [/  +/g, ' '],
  ];
  for (const [re, to] of R) n = n.replace(re, to);
  return n;
}

const near = (a, b, pct) => Math.abs(a - b) <= Math.max(5, Math.max(a, b) * pct);

const dropped = [];
const fams = new Map();
for (const f of fndds) {
  if (EXCLUDE_CAT.test(f.cat) || EXCLUDE_NAME.test(f.name) || f.kcal === undefined) {
    dropped.push(f);
    continue;
  }
  if (/\bNS\b/.test(f.name) && !/fat added, NS as to fat type/.test(f.name)) {
    dropped.push(f);
    continue;
  }
  const p = parts(f.name);
  if (!fams.has(p.rest)) fams.set(p.rest, []);
  fams.get(p.rest).push({ f, ...p });
}

const FORM_RANK = { fresh: 0, null: 1, frozen: 2, canned: 3 };
let keep = [];
for (const [key, list] of fams) {
  const bestForm = Math.min(...list.map(x => FORM_RANK[x.form]));
  const sameForm = list.filter(x => FORM_RANK[x.form] === bestForm);
  const plain = sameForm.filter(x => x.fat === null || x.fat === 'none');
  let withFat = ['fatNS', 'oil', 'butter'].map(k => sameForm.find(x => x.fat === k)).find(Boolean);
  // A cooked-with-fat version only when it really has more energy than the plain one.
  if (withFat && plain.length && near(withFat.f.kcal, plain[0].f.kcal, 0.1)) withFat = undefined;
  for (const x of sameForm) {
    if (!plain.includes(x) && x !== withFat) continue;
    let name = clean(key);
    if ((x.form === 'canned' || x.form === 'frozen') && !new RegExp(x.form, 'i').test(name)) name += `, ${x.form}`;
    if (x === withFat) name += x.fat === 'butter' ? ', with butter' : x.fat === 'oil' ? ', with oil' : ', with butter or oil';
    keep.push({ ...x.f, name, orig: x.f.name });
  }
}

// Twins that only differ by something that doesn't change the calories (decaf, less salt...).
const QUAL = /, (decaffeinated|reduced sodium|low sodium|with calcium added|calcium fortified|50% less caffeine|blend of regular and decaffeinated|lightly salted|unsalted|no salt added)(?=,|$| \()/;
const names = new Set(keep.map(k => k.name));
keep = keep.filter(k => {
  if (!QUAL.test(k.name)) return true;
  const twin = k.name.replace(new RegExp(QUAL.source, 'g'), '');
  return !names.has(twin);
});

// Fast food / restaurant twins that are about the same as the home-made one.
const byName = new Map(keep.map(k => [k.name, k]));
keep = keep.filter(k => {
  const m = k.name.match(/^(.*) \((fast food|restaurant)\)(.*)$/);
  if (!m) return true;
  const home = byName.get(m[1] + m[3]);
  return !(home && near(home.kcal, k.kcal, 0.12));
});

// Hand-made rules: drops and better names.
const FRUIT = /^(Apples|Bananas|Blueberries and other berries|Citrus fruits|Grapes|Melons|Mango and papaya|Other fruits and fruit salads|Peaches and nectarines|Pears|Pineapple|Strawberries|Dried fruits)$/;
const names2 = new Set(keep.map(k => k.name));
const copies = [];
// The review list shows names after RENAME (and fruit ", raw" removal), so rules may use either form.
const shown = k => {
  let s = k.name;
  for (const [re, to] of RENAME) s = s.replace(re, to);
  return FRUIT.test(k.cat) ? s.replace(/, raw$/, '') : s;
};
const usedKeys = new Set();
keep = keep.filter(k => {
  const key = k.name in NAMES ? k.name : shown(k) in NAMES ? shown(k) : null;
  if (key !== null) {
    usedKeys.add(key);
    const to = NAMES[key];
    if (!to) return false;
    const list = Array.isArray(to) ? to : [to];
    k.name = list[0];
    k.fixed = true;
    for (const extra of list.slice(1)) copies.push({ ...k, name: extra });
    return true;
  }
  if (ONLY_NAMED.has(k.cat)) return false;
  if (DROP.some(re => re.test(k.name))) return false;
  const m = k.name.match(/^(.+), with oil$/);
  if (m && (names2.has(m[1] + ', cooked, with butter or oil') || names2.has(m[1] + ', cooked'))) return false;
  return true;
});
keep.push(...copies);
for (const k of keep) {
  if (k.fixed) continue;
  for (const [re, to] of RENAME) k.name = k.name.replace(re, to);
  if (FRUIT.test(k.cat)) k.name = k.name.replace(/, raw$/, '');
}
const finalUsed = new Set();
keep = keep.filter(k => {
  if (DROP_FINAL.has(k.name)) return finalUsed.add(k.name), false;
  if (k.name in RENAME_FINAL) {
    finalUsed.add(k.name);
    k.name = RENAME_FINAL[k.name];
  }
  return true;
});
for (const n of [...DROP_FINAL, ...Object.keys(RENAME_FINAL)]) if (!finalUsed.has(n)) console.log('final rule matched nothing:', n);
const seen = new Set();
keep = keep.filter(k => {
  const n = k.name.toLowerCase();
  if (seen.has(n)) return false;
  seen.add(n);
  return true;
});

fs.writeFileSync('keep.json', JSON.stringify(keep));
const byCat = {};
for (const k of keep) (byCat[k.cat] ??= []).push(k);
let out = '';
for (const [cat, list] of Object.entries(byCat).sort()) {
  out += `\n== ${cat} (${list.length})\n`;
  for (const k of list) out += `${k.name} | ${Math.round(k.kcal)}\n`;
}
fs.writeFileSync('review.txt', out);
console.log('kept', keep.length);
const unused = Object.keys(NAMES).filter(k => !usedKeys.has(k));
console.log('rules that matched nothing:', unused.length);
for (const k of unused) console.log('  ' + k);
