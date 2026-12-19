// Turns a sentence like "two eggs, a slice of toast and a banana" into foods to log.
// Works fully on the phone: it looks for the person's own foods first, then foods they've
// logged before, then FitLog's built-in everyday foods, then the many more built-in foods.
import type { FoodItem, MyFood } from '@/store/types';
import { COMMON_FOODS, commonToFood, MORE_FOODS, type CommonFood } from './common';

export type Found = Omit<FoodItem, 'id' | 'time' | 'meal'> & { key: string; said: string; portion: string; count: number };

const NUMBERS: Record<string, number | undefined> = {
  a: 1, an: 1, one: 1, single: 1, two: 2, couple: 2, double: 2, three: 3, few: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: 0.5, quarter: 0.25,
};

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9'.\- ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Every food name/phrase that can be recognised, with where it comes from. */
interface Candidate {
  phrase: string;
  make: (count: number, grams?: number) => Omit<FoodItem, 'id' | 'time' | 'meal'> & { portion: string };
  key: string;
}

function candidates(myFoods: MyFood[], recent: FoodItem[]): Candidate[] {
  const list: Candidate[] = [];
  for (const f of myFoods) {
    list.push({
      key: 'my:' + f.id,
      phrase: clean(f.name),
      make: count => ({ name: f.name, kcal: Math.round(f.kcal * count), protein: f.protein === undefined ? undefined : Math.round(f.protein * count * 10) / 10, portion: f.portion }),
    });
  }
  for (const f of recent) {
    const phrase = clean(f.name);
    if (!phrase || phrase.length < 3) continue;
    list.push({
      key: 'recent:' + f.id,
      phrase,
      make: (count, grams) => {
        if (grams && f.per100?.kcal !== undefined) {
          return { name: f.name, kcal: Math.round((f.per100.kcal * grams) / 100), protein: f.per100.protein === undefined ? undefined : Math.round((f.per100.protein * grams) / 10) / 10, amount: grams, unit: f.unit, per100: f.per100, barcode: f.barcode, brand: f.brand, portion: `${grams} ${f.unit ?? 'g'}` };
        }
        return {
          name: f.name,
          kcal: Math.round(f.kcal * count),
          protein: f.protein === undefined ? undefined : Math.round(f.protein * count * 10) / 10,
          amount: f.amount === undefined ? undefined : Math.round(f.amount * count),
          unit: f.unit,
          per100: f.per100,
          barcode: f.barcode,
          brand: f.brand,
          portion: f.amount ? `${f.amount} ${f.unit ?? 'g'}` : '',
        };
      },
    });
  }
  const builtIn = (f: CommonFood, phrase: string) =>
    list.push({
      key: 'common:' + f.id,
      phrase,
      make: (count, grams) => {
        const n = grams ? grams / f.g : count;
        return { ...commonToFood(f, n), portion: grams ? `${grams} ${f.unit}` : f.portion };
      },
    });
  for (const f of COMMON_FOODS) for (const w of f.words) builtIn(f, w);
  // The many more foods, by their name when it's a plain one ("latte", "cheeseburger", "egg white";
  // not "Milk, 1% fat"). The everyday foods above win when both have the same name.
  for (const f of MORE_FOODS) {
    const name = f.name.replace(/\s*\(.*?\)/g, '');
    if (/[,/]| or /.test(name)) continue;
    const phrase = clean(name);
    if (phrase.length >= 3) builtIn(f, phrase);
  }
  return list;
}

export interface Understood {
  found: Found[];
  notFound: string[];
}

const UNIT_WORDS = new Set(['g', 'gram', 'grams', 'ml', 'millilitres', 'milliliters']);
const SPLIT_WORDS = new Set([',', 'and', 'plus', 'then', 'also', 'with', '&']);
const FILLER_WORDS = new Set(
  ('a an i ive we had have ate eaten eat drank drink just some about around my for breakfast lunch dinner supper snack today this morning ' +
    'afternoon evening of the bit little big small large medium slice slices piece pieces cup cups glass glasses bowl bowls plate plates can cans ' +
    'packet packets tin tins handful handfuls spoon spoons tablespoon tablespoons teaspoon teaspoons portion portions serving servings scoop scoops ' +
    'bar bars rasher rashers was were it its that')
    .split(' '),
);

/** Understands a spoken or typed sentence, e.g. "I had two eggs a slice of toast and a banana". */
export function understand(text: string, myFoods: MyFood[], recent: FoodItem[]): Understood {
  // Phrase -> food. Your own foods win over ones logged before, which win over built-in ones.
  const byPhrase = new Map<string, Candidate>();
  let longest = 1;
  for (const c of candidates(myFoods, recent)) {
    if (!c.phrase || byPhrase.has(c.phrase)) continue;
    byPhrase.set(c.phrase, c);
    longest = Math.max(longest, c.phrase.split(' ').length);
  }
  const lookup = (phrase: string) =>
    byPhrase.get(phrase) ?? (phrase.endsWith('es') ? byPhrase.get(phrase.slice(0, -2)) : undefined) ?? (phrase.endsWith('s') ? byPhrase.get(phrase.slice(0, -1)) : undefined);

  const tokens = clean(text.replace(/(\d)\s?(g|ml)\b/gi, '$1 $2').replace(/[,;]/g, ' , ').replace(/\.(?!\d)/g, ' , ')).split(' ').filter(Boolean);
  const found: Found[] = [];
  const notFound: string[] = [];
  let count: number | undefined;
  let grams: number | undefined;
  let unknown: string[] = [];
  const flushUnknown = () => {
    if (unknown.length) notFound.push(unknown.join(' '));
    unknown = [];
  };

  for (let i = 0; i < tokens.length; ) {
    const tok = tokens[i];
    // Amounts: "2", "two", "half", "200 g".
    const num = /^\d+([.,]\d+)?$/.test(tok) ? parseFloat(tok.replace(',', '.')) : NUMBERS[tok];
    if (num !== undefined && tok !== 'a' && tok !== 'an') {
      if (/^\d/.test(tok) && UNIT_WORDS.has(tokens[i + 1])) {
        grams = Math.round(num);
        i += 2;
      } else {
        count = num;
        i += 1;
      }
      continue;
    }
    // The longest food name that starts here.
    let hit: Candidate | undefined;
    let len = 0;
    for (let n = Math.min(longest, tokens.length - i); n >= 1; n--) {
      const c = lookup(tokens.slice(i, i + n).join(' '));
      if (c) { hit = c; len = n; break; }
    }
    if (hit) {
      flushUnknown();
      const made = hit.make(count ?? 1, grams);
      found.push({ ...made, key: `${hit.key}#${found.length}`, said: tokens.slice(i, i + len).join(' '), count: grams ? 1 : (count ?? 1) });
      count = undefined;
      grams = undefined;
      i += len;
      continue;
    }
    if (SPLIT_WORDS.has(tok)) flushUnknown();
    else if (!FILLER_WORDS.has(tok)) unknown.push(tok);
    i += 1;
  }
  flushUnknown();
  return { found, notFound };
}
