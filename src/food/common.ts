// Everyday foods that ship with FitLog, so suggestions and "say what you ate" work instantly,
// even without internet. Values are typical averages (per 100 g or 100 ml) from public food
// tables; people can always change the amount or numbers before adding.
import type { FoodItem, Meal, Per100 } from '@/store/types';

export interface CommonFood {
  id: string;
  name: string;
  portion: string; // what one portion is, e.g. "1 large egg"
  g: number; // grams (or ml) in one portion
  unit: 'g' | 'ml';
  kcal: number; // per 100
  protein: number; // per 100
  carbs: number; // per 100
  fat: number; // per 100
  when: string; // good for: b = breakfast, l = lunch, d = dinner, s = snack
  words: string[]; // what people call it (used to understand speech), most specific first
}

type Row = [id: string, name: string, portion: string, g: number, kcal: number, protein: number, carbs: number, fat: number, when: string, words: string, unit?: 'ml'];

// prettier-ignore
const ROWS: Row[] = [
  // Breakfast
  ['egg', 'Egg', '1 large egg', 50, 143, 12.6, 0.7, 9.5, 'bl', 'boiled egg|fried egg|scrambled egg|egg'],
  ['toast', 'White bread or toast', '1 slice', 30, 265, 9, 49, 3.2, 'bls', 'toast white bread|white bread toast|toasted white bread|white toast|white bread|toast|slice of bread|bread'],
  ['brown-bread', 'Brown bread or toast', '1 slice', 30, 247, 13, 41, 3.4, 'bls', 'toast brown bread|brown bread toast|toasted brown bread|brown toast|toast whole wheat bread|brown bread|whole wheat bread|wholewheat bread'],
  ['oats', 'Oats porridge', '1 bowl', 240, 71, 2.5, 12, 1.5, 'b', 'oats|oatmeal|oat porridge|porridge'],
  ['pap', 'Maize meal (pap)', '1 plate', 250, 100, 2.3, 22, 0.4, 'bld', 'mielie pap|mieliepap|maize porridge|pap|putu'],
  ['cornflakes', 'Cornflakes', '1 bowl (30 g)', 30, 357, 7.5, 84, 0.4, 'b', 'cornflakes|corn flakes|cereal'],
  ['weetbix', 'Weet-Bix', '2 biscuits', 34, 362, 12, 68, 1.4, 'b', 'weet-bix|weetbix|weet bix'],
  ['rusk', 'Rusk', '1 rusk', 35, 420, 7, 65, 14, 'bs', 'rusk|beskuit'],
  ['milk', 'Milk', '1 cup', 250, 61, 3.2, 4.8, 3.3, 'bs', 'milk', 'ml'],
  ['yoghurt', 'Yoghurt', '1 tub', 175, 75, 4, 9, 2, 'bs', 'yoghurt|yogurt'],
  ['banana', 'Banana', '1 medium', 118, 89, 1.1, 23, 0.3, 'bs', 'banana'],
  ['apple', 'Apple', '1 medium', 182, 52, 0.3, 14, 0.2, 'ls', 'apple'],
  ['orange', 'Orange', '1 medium', 131, 47, 0.9, 12, 0.1, 'bs', 'orange'],
  ['blueberries', 'Blueberries', '1 cup', 148, 57, 0.7, 14, 0.3, 'bs', 'blueberries|blueberry'],
  ['strawberries', 'Strawberries', '1 cup', 152, 32, 0.7, 7.7, 0.3, 'bs', 'strawberries|strawberry'],
  ['grapes', 'Grapes', '1 cup', 151, 69, 0.7, 18, 0.2, 's', 'grapes|grape'],
  ['avocado', 'Avocado', '1 avocado', 200, 160, 2, 8.5, 15, 'bl', 'avocado|avo'],
  ['peanut-butter', 'Peanut butter', '1 tablespoon', 16, 588, 25, 20, 50, 'bs', 'peanut butter'],
  ['butter', 'Butter', '1 teaspoon', 5, 717, 0.9, 0.1, 81, 'b', 'butter|margarine|marge'],
  ['jam', 'Jam', '1 tablespoon', 20, 250, 0.4, 62, 0.1, 'b', 'jam'],
  ['honey', 'Honey', '1 teaspoon', 7, 304, 0.3, 82, 0, 'b', 'honey'],
  ['cheese', 'Cheese', '1 slice', 20, 402, 25, 1.3, 33, 'bls', 'cheddar|cheese'],
  ['bacon', 'Bacon', '2 rashers', 32, 541, 37, 1.4, 42, 'b', 'bacon'],
  ['coffee', 'Coffee with milk', '1 cup', 250, 16, 0.8, 1.6, 0.7, 'bs', 'cappuccino|latte|coffee', 'ml'],
  ['tea', 'Tea with milk', '1 cup', 250, 12, 0.5, 1.3, 0.5, 'bs', 'rooibos|tea', 'ml'],
  ['sugar', 'Sugar', '1 teaspoon', 4, 387, 0, 100, 0, 'b', 'sugar'],
  ['juice', 'Orange juice', '1 glass', 250, 45, 0.7, 10.4, 0.2, 'b', 'orange juice|juice', 'ml'],
  ['pancake', 'Pancake', '1 pancake', 40, 227, 6.4, 28, 9.7, 'bs', 'pancakes|pancake|flapjacks|crumpets'],
  // Lunch & dinner
  ['chicken-breast', 'Chicken breast', '100 g cooked', 100, 165, 31, 0, 3.6, 'ld', 'chicken breast|chicken fillet'],
  ['chicken', 'Chicken (roast or braai)', '1 piece', 120, 229, 25, 0, 15, 'ld', 'braai chicken|roast chicken|chicken piece|chicken thigh|chicken drumstick|chicken'],
  ['mince', 'Beef mince', '100 g cooked', 100, 250, 26, 0, 17, 'ld', 'beef mince|mince'],
  ['steak', 'Steak', '1 steak', 200, 210, 28, 0, 10, 'd', 'rump steak|steak'],
  ['boerewors', 'Boerewors', '1 piece', 100, 280, 15, 3, 23, 'ld', 'boerewors|wors|sausage'],
  ['biltong', 'Biltong', '50 g', 50, 290, 56, 2, 6, 's', 'biltong|droewors'],
  ['fish', 'Fish (hake)', '1 fillet', 120, 105, 23, 0, 1.4, 'ld', 'hake|fish'],
  ['tuna', 'Tuna', '1 tin', 120, 116, 26, 0, 0.8, 'ls', 'tuna'],
  ['rice', 'White rice', '1 cup cooked', 160, 130, 2.7, 28, 0.3, 'ld', 'white rice|rice'],
  ['brown-rice', 'Brown rice', '1 cup cooked', 195, 112, 2.3, 24, 0.8, 'ld', 'brown rice'],
  ['pasta', 'Pasta', '1 cup cooked', 140, 158, 5.8, 31, 0.9, 'ld', 'spaghetti|macaroni|pasta|noodles'],
  ['potato', 'Potato', '1 medium', 170, 87, 1.9, 20, 0.1, 'ld', 'potatoes|potato'],
  ['sweet-potato', 'Sweet potato', '1 medium', 150, 90, 2, 21, 0.2, 'ld', 'sweet potato'],
  ['fries', 'Chips (fries)', '1 medium portion', 115, 312, 3.4, 41, 15, 'ld', 'slap chips|fries|chips'],
  ['samp', 'Samp and beans', '1 cup', 200, 120, 5, 22, 0.8, 'ld', 'samp and beans|samp'],
  ['chakalaka', 'Chakalaka', '½ cup', 100, 80, 2.5, 10, 3.5, 'ld', 'chakalaka'],
  ['salad', 'Green salad', '1 bowl', 100, 20, 1.2, 3, 0.2, 'ld', 'salad'],
  ['veg', 'Mixed vegetables', '1 cup', 150, 65, 2.6, 13, 0.2, 'ld', 'mixed vegetables|vegetables|veggies|veg'],
  ['broccoli', 'Broccoli', '1 cup', 90, 34, 2.8, 7, 0.4, 'ld', 'broccoli'],
  ['tomato', 'Tomato', '1 medium', 123, 18, 0.9, 3.9, 0.2, 'ls', 'tomatoes|tomato'],
  ['cucumber', 'Cucumber', '½ cup', 52, 15, 0.7, 3.6, 0.1, 'ls', 'cucumber'],
  ['carrot', 'Carrot', '1 medium', 61, 41, 0.9, 10, 0.2, 'ls', 'carrots|carrot'],
  ['baked-beans', 'Baked beans', '½ cup', 130, 94, 4.8, 21, 0.4, 'bl', 'baked beans|beans'],
  ['lentils', 'Lentils', '1 cup cooked', 198, 116, 9, 20, 0.4, 'ld', 'lentils'],
  ['wrap', 'Chicken wrap', '1 wrap', 220, 220, 12, 22, 9, 'l', 'chicken wrap|wrap'],
  ['sandwich', 'Sandwich', '1 sandwich', 150, 250, 13, 28, 10, 'l', 'sandwich|sarmie'],
  ['burger', 'Burger', '1 burger', 220, 254, 13, 24, 12, 'ld', 'hamburger|burger'],
  ['pizza', 'Pizza', '1 slice', 107, 266, 11, 33, 10, 'ld', 'pizza'],
  ['vetkoek', 'Vetkoek', '1 vetkoek', 80, 330, 7, 45, 14, 'ls', 'vetkoek|fat cake|amagwinya'],
  ['bunny', 'Bunny chow', '1 quarter', 350, 200, 9, 25, 7, 'ld', 'bunny chow|bunny'],
  ['soup', 'Soup', '1 bowl', 250, 40, 2, 6, 1, 'ld', 'soup', 'ml'],
  ['beef-stew', 'Beef stew', '1 cup', 250, 100, 9, 6, 4.5, 'ld', 'beef stew|stew'],
  // Snacks & drinks
  ['nuts', 'Nuts', '1 handful', 30, 607, 20, 22, 54, 's', 'almonds|cashews|nuts'],
  ['peanuts', 'Peanuts', '1 handful', 30, 567, 26, 16, 49, 's', 'peanuts'],
  ['crisps', 'Crisps', '1 small packet', 36, 536, 7, 53, 34, 's', 'packet of chips|crisps|simba|niknaks'],
  ['chocolate', 'Chocolate', '1 bar', 50, 535, 7.7, 59, 30, 's', 'chocolate bar|chocolate'],
  ['biscuit', 'Biscuit', '1 biscuit', 12, 480, 6, 66, 21, 's', 'biscuits|biscuit|cookies|cookie'],
  ['muffin', 'Muffin', '1 muffin', 113, 377, 5, 54, 16, 'bs', 'muffin'],
  ['shake', 'Protein shake', '1 scoop', 30, 400, 78, 8, 6, 'bs', 'protein shake|whey|shake'],
  ['protein-bar', 'Protein bar', '1 bar', 60, 350, 33, 40, 10, 's', 'protein bar'],
  ['popcorn', 'Popcorn', '3 cups', 24, 387, 13, 78, 4.5, 's', 'popcorn'],
  ['cooldrink', 'Cooldrink (cola)', '1 can', 330, 42, 0, 10.6, 0, 's', 'cool drink|cooldrink|coke|cola|soda|fizzy drink', 'ml'],
  ['beer', 'Beer', '1 can', 340, 43, 0.5, 3.6, 0, 's', 'beer', 'ml'],
  ['wine', 'Wine', '1 glass', 150, 83, 0.1, 2.6, 0, 's', 'wine', 'ml'],
  ['energy-drink', 'Energy drink', '1 can', 250, 45, 0, 11, 0, 's', 'energy drink|red bull|monster', 'ml'],
];

export const COMMON_FOODS: CommonFood[] = ROWS.map(([id, name, portion, g, kcal, protein, carbs, fat, when, words, unit]) => ({
  id,
  name,
  portion,
  g,
  unit: unit ?? 'g',
  kcal,
  protein,
  carbs,
  fat,
  when,
  words: words.split('|'),
}));

export const commonById = (id: string) => COMMON_FOODS.find(f => f.id === id);

const MEAL_LETTER: Record<Meal, string> = { breakfast: 'b', lunch: 'l', dinner: 'd', snack: 's' };
export const goodFor = (f: CommonFood, meal: Meal) => f.when.includes(MEAL_LETTER[meal]);

/** One portion (times `count`) as a food to log. */
export function commonToFood(f: CommonFood, count = 1): Omit<FoodItem, 'id' | 'time' | 'meal'> {
  const amount = Math.round(f.g * count);
  const per100: Per100 = { kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat };
  return {
    name: f.name,
    kcal: Math.round((f.kcal * amount) / 100),
    protein: Math.round((f.protein * amount) / 10) / 10,
    carbs: Math.round((f.carbs * amount) / 10) / 10,
    fat: Math.round((f.fat * amount) / 10) / 10,
    amount,
    unit: f.unit,
    per100,
  };
}
