// Everyday foods that ship with FitLog, so suggestions and "say what you ate" work instantly,
// even without internet. Values are per 100 g or 100 ml as eaten, taken from the USDA food tables
// (FoodData Central: SR Legacy and the FNDDS everyday dishes) where they have the food, otherwise
// typical label values; people can always change the amount or numbers before adding.
// Foods only eaten in southern Africa (pap, biltong...) are marked `local`: everyone can search
// for them, but they are only suggested to people there.
// Over a thousand more foods (more.ts, also from USDA) only show up when searched for by name.
import type { FoodItem, Meal, Per100 } from '@/store/types';
import { MORE_ROWS } from './more';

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
  local?: boolean; // a southern African food: only suggested to people there
  alcohol?: number; // g of alcohol per 100 (drinks): part of the kcal, 7 kcal per g
}

/** Foods mostly eaten in southern Africa. */
const LOCAL = new Set(['pap', 'rusk', 'samp', 'chakalaka', 'boerewors', 'biltong', 'vetkoek', 'bunny', 'polony']);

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
  ['coffee', 'Coffee with milk', '1 cup', 250, 16, 0.8, 1.6, 0.7, 'bs', 'coffee with milk|white coffee|coffee', 'ml'],
  ['tea', 'Tea with milk', '1 cup', 250, 12, 0.5, 1.3, 0.5, 'bs', 'rooibos|tea', 'ml'],
  ['sugar', 'Sugar', '1 teaspoon', 4, 387, 0, 100, 0, 'b', 'sugar'],
  ['juice', 'Orange juice', '1 glass', 250, 45, 0.7, 10.4, 0.2, 'b', 'orange juice|juice', 'ml'],
  ['pancake', 'Pancake', '1 pancake', 40, 227, 6.4, 28, 9.7, 'bs', 'pancakes|pancake|flapjacks|crumpets'],
  ['bagel', 'Bagel', '1 bagel', 105, 264, 10.6, 52.4, 1.3, 'bl', 'bagels|bagel'],
  ['croissant', 'Croissant', '1 croissant', 57, 406, 8.2, 45.8, 21, 'bs', 'croissants|croissant'],
  ['english-muffin', 'English muffin', '1 muffin', 52, 270, 10.3, 52.6, 2, 'b', 'english muffins|english muffin'],
  ['waffle', 'Waffle', '1 waffle', 35, 312, 7.2, 49.3, 9.6, 'b', 'waffles|waffle'],
  ['french-toast', 'French toast', '1 slice', 65, 229, 7.7, 25, 10.8, 'b', 'french toast|eggy bread'],
  ['hash-browns', 'Hash browns', '1 hash brown', 60, 197, 2.5, 26.6, 9, 'b', 'hash browns|hash brown'],
  ['sausage', 'Pork sausage', '2 sausages', 50, 325, 18.5, 1.4, 27.2, 'bld', 'pork sausages|pork sausage|breakfast sausage|sausages|sausage'],
  ['granola-bar', 'Granola bar', '1 bar', 28, 443, 7.4, 67.3, 17.2, 'bs', 'granola bar|cereal bar|muesli bar'],
  ['maple-syrup', 'Maple syrup', '1 tablespoon', 20, 260, 0, 67, 0.1, 'b', 'maple syrup|syrup'],
  ['choc-spread', 'Chocolate hazelnut spread', '1 tablespoon', 19, 539, 5.4, 62.4, 29.7, 'bs', 'chocolate spread|nutella'],
  ['cream-cheese', 'Cream cheese', '1 tablespoon', 15, 350, 6.2, 5.5, 34.4, 'bs', 'cream cheese'],
  ['low-fat-milk', 'Low-fat milk (2%)', '1 cup', 250, 50, 3.3, 4.8, 2, 'bs', 'low fat milk|lowfat milk|2% milk|semi skimmed milk', 'ml'],
  ['skim-milk', 'Skim milk (fat free)', '1 cup', 250, 34, 3.4, 5, 0.1, 'bs', 'skim milk|skimmed milk|fat free milk', 'ml'],
  ['almond-milk', 'Almond milk (unsweetened)', '1 cup', 250, 15, 0.4, 1.3, 1, 'bs', 'almond milk', 'ml'],
  ['oat-milk', 'Oat milk', '1 cup', 250, 45, 0.7, 5.4, 2.3, 'bs', 'oat milk', 'ml'],
  ['soy-milk', 'Soy milk', '1 cup', 250, 43, 2.6, 4.9, 1.5, 'bs', 'soy milk|soya milk', 'ml'],
  ['black-coffee', 'Black coffee', '1 cup', 250, 1, 0.1, 0, 0, 'bs', 'black coffee|americano|espresso|filter coffee', 'ml'],
  ['hot-chocolate', 'Hot chocolate (made with milk)', '1 mug', 250, 91, 2.7, 16.5, 1.5, 'bs', 'hot chocolate|cocoa', 'ml'],
  ['rye-bread', 'Rye bread', '1 slice', 32, 259, 8.5, 48.3, 3.3, 'bl', 'rye bread'],
  ['sourdough', 'Sourdough or French bread', '1 slice', 40, 272, 10.8, 51.9, 2.4, 'bl', 'sourdough bread|sourdough|french bread|baguette'],
  ['pita', 'Pita bread', '1 pita', 60, 275, 9.1, 55.7, 1.2, 'l', 'pita bread|pitta|pita'],
  ['tortilla', 'Tortilla wrap', '1 tortilla', 49, 306, 8.2, 49.4, 8, 'l', 'tortilla wrap|tortillas|tortilla'],
  ['naan', 'Naan bread', '1 naan', 90, 291, 9.6, 50.4, 5.7, 'ld', 'naan bread|naan'],
  ['roti', 'Roti or chapati', '1 roti', 40, 297, 11.2, 46.4, 7.5, 'ld', 'chapati|chapatti|roti'],
  ['muesli', 'Muesli', '½ cup', 45, 365, 10, 66, 6, 'b', 'muesli'],
  ['granola', 'Granola', '½ cup', 60, 489, 13.7, 53.9, 24.3, 'bs', 'granola'],
  ['greek-yoghurt', 'Greek yoghurt (plain)', '½ cup', 125, 94, 8.8, 4.8, 4.4, 'bs', 'greek yoghurt|greek yogurt'],
  ['cottage-cheese', 'Cottage cheese', '½ cup', 100, 98, 11.1, 3.4, 4.3, 'bls', 'cottage cheese'],
  // Lunch & dinner
  ['chicken-breast', 'Chicken breast', '100 g cooked', 100, 165, 31, 0, 3.6, 'ld', 'chicken breast|chicken fillet'],
  ['chicken', 'Chicken (roast or grilled)', '1 piece', 120, 229, 25, 0, 15, 'ld', 'braai chicken|roast chicken|chicken piece|chicken quarter|chicken'],
  ['polony', 'Polony', '2 slices', 40, 230, 11, 8, 17, 'ls', 'polony'],
  ['mince', 'Beef mince', '100 g cooked', 100, 250, 26, 0, 17, 'ld', 'beef mince|ground beef|mince'],
  ['steak', 'Steak', '1 steak', 200, 210, 28, 0, 10, 'd', 'rump steak|beef steak|steak'],
  ['boerewors', 'Boerewors', '1 piece', 100, 280, 15, 3, 23, 'ld', 'boerewors|wors'],
  ['biltong', 'Biltong', '50 g', 50, 290, 56, 2, 6, 's', 'biltong|droewors'],
  ['fish', 'White fish (hake, cod)', '1 fillet', 120, 105, 23, 0, 1.4, 'ld', 'white fish|hake|cod|haddock|fish'],
  ['tuna', 'Tuna', '1 tin', 120, 116, 26, 0, 0.8, 'ls', 'tuna'],
  ['rice', 'White rice', '1 cup cooked', 160, 130, 2.7, 28, 0.3, 'ld', 'white rice|rice'],
  ['brown-rice', 'Brown rice', '1 cup cooked', 195, 112, 2.3, 24, 0.8, 'ld', 'brown rice'],
  ['pasta', 'Pasta', '1 cup cooked', 140, 158, 5.8, 31, 0.9, 'ld', 'spaghetti|macaroni|penne|pasta'],
  ['potato', 'Potato', '1 medium', 170, 87, 1.9, 20, 0.1, 'ld', 'potatoes|potato'],
  ['sweet-potato', 'Sweet potato', '1 medium', 150, 90, 2, 21, 0.2, 'ld', 'sweet potato'],
  ['fries', 'Fries (chips)', '1 medium portion', 115, 312, 3.4, 41, 15, 'ld', 'slap chips|fries|chips'],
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
  ['burger', 'Burger', '1 burger', 220, 254, 13, 24, 12, 'ld', 'beef burger|hamburger|burger'],
  ['pizza', 'Pizza', '1 slice', 107, 266, 11, 33, 10, 'ld', 'pizza'],
  ['vetkoek', 'Vetkoek', '1 vetkoek', 80, 330, 7, 45, 14, 'ls', 'vetkoek|fat cake|amagwinya'],
  ['bunny', 'Bunny chow', '1 quarter', 350, 200, 9, 25, 7, 'ld', 'bunny chow|bunny'],
  ['soup', 'Soup', '1 bowl', 250, 40, 2, 6, 1, 'ld', 'soup', 'ml'],
  ['beef-stew', 'Beef stew', '1 cup', 250, 100, 9, 6, 4.5, 'ld', 'beef stew|stew'],
  ['drumstick', 'Chicken drumstick', '1 drumstick', 75, 191, 23.4, 0, 10.2, 'ld', 'chicken drumsticks|chicken drumstick|drumsticks|drumstick|chicken leg'],
  ['thigh', 'Chicken thigh', '1 thigh', 90, 232, 23.3, 0, 14.7, 'ld', 'chicken thighs|chicken thigh|thighs|thigh'],
  ['wings', 'Chicken wings', '3 wings', 100, 254, 23.8, 0, 16.9, 'ld', 'chicken wings|chicken wing|wings|wing'],
  ['fried-chicken', 'Fried chicken (crumbed)', '1 piece', 110, 267, 21.1, 7.6, 16.9, 'ld', 'fried chicken|crumbed chicken|kfc|chicken strips|chicken schnitzel|schnitzel'],
  ['nuggets', 'Chicken nuggets', '6 nuggets', 96, 307, 15.9, 14.9, 20.4, 'lds', 'chicken nuggets|nuggets|nugget'],
  ['chicken-livers', 'Chicken livers', '100 g cooked', 100, 167, 24.5, 0.9, 6.5, 'ld', 'chicken livers|chicken liver|livers|liver'],
  ['chicken-curry', 'Chicken curry', '1 cup', 240, 107, 6.5, 6.5, 6.5, 'ld', 'chicken curry|curry'],
  ['turkey', 'Turkey breast', '100 g cooked', 100, 136, 29.5, 0, 2, 'ld', 'roast turkey|turkey breast|turkey'],
  ['deli-turkey', 'Turkey slices', '2 slices', 30, 106, 14.8, 2.2, 3.8, 'bls', 'turkey slices|sliced turkey|deli turkey'],
  ['roast-beef', 'Roast beef (sliced)', '2 slices', 30, 115, 18.6, 0.6, 3.7, 'ls', 'roast beef'],
  ['meatballs', 'Meatballs', '4 meatballs', 100, 286, 14.4, 8.1, 22.2, 'ld', 'beef meatballs|meatballs|meatball'],
  ['ribs', 'Pork ribs', '100 g cooked', 100, 397, 29.1, 0, 30.3, 'd', 'pork ribs|spare ribs|spareribs|ribs'],
  ['turkey-mince', 'Turkey mince', '100 g cooked', 100, 203, 27.4, 0, 10.4, 'ld', 'turkey mince|ground turkey'],
  ['pork-chop', 'Pork chop', '1 chop', 120, 209, 25.6, 0, 11.1, 'd', 'pork chops|pork chop|pork'],
  ['lamb-chop', 'Lamb chop', '1 chop', 80, 297, 26.1, 0, 20.6, 'd', 'lamb chops|lamb chop|lamb|mutton chop|mutton'],
  ['ham', 'Ham', '2 slices', 30, 164, 16.6, 3.6, 8.8, 'bls', 'ham'],
  ['lean-mince', 'Lean beef mince (5% fat)', '100 g cooked', 100, 193, 29.2, 0, 7.6, 'ld', 'lean beef mince|lean mince|extra lean mince|lean ground beef'],
  ['mince-10', 'Beef mince (10% fat)', '100 g cooked', 100, 230, 28.4, 0, 12, 'ld', '10% fat mince|90% lean ground beef'],
  ['beef-patty', 'Beef burger patty', '1 patty', 90, 270, 25.8, 0, 17.8, 'ld', 'beef burger patty|burger patty|beef patty|hamburger patty'],
  ['ribeye', 'Ribeye steak', '1 steak', 200, 260, 25, 0, 17.7, 'd', 'beef ribeye|ribeye steak|rib eye steak|ribeye|rib eye|scotch fillet|entrecote'],
  ['sirloin', 'Sirloin steak', '1 steak', 200, 239, 27.1, 0, 14, 'd', 'beef sirloin|sirloin steak|sirloin|striploin|new york strip'],
  ['t-bone', 'T-bone steak', '1 steak', 250, 252, 26.2, 0, 15.6, 'd', 'beef t-bone|t-bone steak|t-bone|t bone|porterhouse'],
  ['fillet-steak', 'Beef fillet (tenderloin)', '1 steak', 150, 273, 26.4, 0, 17.8, 'd', 'beef fillet|fillet steak|filet mignon|beef tenderloin|tenderloin steak'],
  ['flank', 'Flank or skirt steak', '1 steak', 150, 192, 27.7, 0, 8.2, 'd', 'beef flank|flank steak|skirt steak|bavette|flat iron'],
  ['roast-beef-joint', 'Roast beef (joint)', '100 g cooked', 100, 206, 29.1, 0, 9.7, 'd', 'beef roast|roast of beef|topside|silverside|sunday roast'],
  ['pot-roast', 'Pot roast (beef chuck)', '100 g cooked', 100, 251, 28.4, 0, 15.3, 'd', 'pot roast|chuck roast|beef chuck|braised beef'],
  ['brisket', 'Beef brisket', '100 g cooked', 100, 291, 26.8, 0, 19.5, 'd', 'beef brisket|brisket'],
  ['short-ribs', 'Beef short ribs', '100 g cooked', 100, 471, 21.6, 0, 42, 'd', 'beef short ribs|short ribs|beef ribs'],
  ['stew-beef', 'Stewing beef (cubes)', '100 g cooked', 100, 251, 28.4, 0, 15.3, 'ld', 'stewing beef|stew meat|beef cubes|beef chunks|goulash meat|beef strips'],
  ['oxtail', 'Oxtail', '100 g cooked', 100, 257, 25.9, 0, 16.5, 'd', 'beef oxtail|oxtail stew|oxtails|oxtail'],
  ['corned-beef', 'Corned beef', '2 slices', 60, 250, 27.1, 0, 14.9, 'bls', 'corned beef|bully beef|salt beef'],
  ['beef-liver', 'Beef liver', '100 g cooked', 100, 175, 26.5, 5.2, 4.7, 'ld', 'beef liver|ox liver|calf liver|calves liver'],
  ['kidneys', 'Beef kidneys', '100 g cooked', 100, 158, 27.3, 0, 4.7, 'ld', 'beef kidneys|ox kidney|kidneys'],
  ['tongue', 'Beef tongue', '100 g cooked', 100, 284, 19.3, 0, 22.3, 'ld', 'beef tongue|ox tongue|tongue'],
  ['tripe', 'Tripe', '100 g cooked', 100, 94, 11.7, 2, 4, 'ld', 'beef tripe|tripe|mogodu|ulusu|menudo'],
  ['beef-sausage', 'Beef sausage', '2 sausages', 100, 332, 18.2, 0.3, 28, 'bld', 'beef sausages|beef sausage'],
  ['beef-curry', 'Beef curry', '1 cup', 240, 113, 7.6, 6.5, 6.6, 'ld', 'beef curry'],
  ['stroganoff', 'Beef stroganoff', '1 cup', 240, 150, 10.1, 6.2, 9.3, 'd', 'beef stroganoff|stroganoff'],
  ['veal', 'Veal chop', '1 chop', 150, 158, 29.5, 0.1, 4.4, 'd', 'veal chop|veal cutlet|veal'],
  ['lamb-mince', 'Lamb mince', '100 g cooked', 100, 283, 24.8, 0, 19.6, 'ld', 'lamb mince|ground lamb|mutton mince|kofta'],
  ['lamb-leg', 'Roast leg of lamb', '100 g cooked', 100, 258, 25.6, 0, 16.5, 'd', 'leg of lamb|lamb leg|roast lamb'],
  ['lamb-shank', 'Lamb shank', '1 shank (meat only)', 200, 243, 28.4, 0, 13.5, 'd', 'lamb shanks|lamb shank'],
  ['lamb-shoulder', 'Lamb shoulder', '100 g cooked', 100, 337, 31.1, 0, 22.6, 'd', 'lamb shoulder|mutton shoulder|lamb neck'],
  ['lamb-ribs', 'Lamb ribs (rack of lamb)', '100 g cooked', 100, 340, 23.1, 0, 26.8, 'd', 'rack of lamb|lamb rack|lamb ribs|lamb rib|lamb riblets'],
  ['goat', 'Goat meat', '100 g cooked', 100, 143, 27.1, 0, 3, 'ld', 'goat meat|curry goat|goat|chevon'],
  ['venison', 'Venison (deer)', '100 g cooked', 100, 167, 28.1, 0, 5.3, 'd', 'venison steak|venison|deer meat|deer|game meat|springbok|kudu'],
  ['ostrich', 'Ostrich', '100 g cooked', 100, 155, 28.1, 0, 3.9, 'd', 'ostrich steak|ostrich fillet|ostrich'],
  ['rabbit', 'Rabbit', '100 g cooked', 100, 197, 29.1, 0, 8.1, 'd', 'rabbit'],
  ['duck', 'Duck breast', '1 breast', 150, 202, 24.5, 0, 10.8, 'd', 'duck breast|roast duck|duck'],
  ['chicken-mince', 'Chicken mince', '100 g cooked', 100, 189, 23.3, 0, 10.9, 'ld', 'chicken mince|ground chicken'],
  ['pork-belly', 'Pork belly', '100 g cooked', 100, 404, 26.6, 0, 32.2, 'd', 'pork belly|belly pork|crackling|samgyeopsal'],
  ['pork-fillet', 'Pork fillet (tenderloin)', '100 g cooked', 100, 147, 26, 0, 4, 'd', 'pork fillet|pork tenderloin|pork loin'],
  ['pork-roast', 'Roast pork (shoulder)', '100 g cooked', 100, 292, 23.3, 0, 21.4, 'd', 'roast pork|pork roast|pork shoulder|pork neck'],
  ['pork-mince', 'Pork mince', '100 g cooked', 100, 297, 25.7, 0, 20.8, 'ld', 'pork mince|ground pork'],
  ['pulled-pork', 'Pulled pork (in BBQ sauce)', '1 cup', 150, 168, 13.2, 18.7, 4.4, 'ld', 'pulled pork'],
  ['gammon', 'Gammon (roast ham)', '100 g', 100, 165, 22, 0.5, 7.7, 'ld', 'gammon steak|gammon|roast ham|glazed ham|ham steak'],
  ['turkey-bacon', 'Turkey bacon', '2 rashers', 30, 368, 29.5, 4.2, 25.9, 'b', 'turkey bacon'],
  ['salami', 'Salami', '5 slices', 30, 425, 21.7, 1.2, 37, 'ls', 'salami'],
  ['pepperoni', 'Pepperoni', '10 slices', 20, 504, 19.2, 1.2, 46.3, 'ls', 'pepperoni'],
  ['chorizo', 'Chorizo', '½ sausage', 50, 341, 19.3, 2.6, 28.1, 'bld', 'chorizo'],
  ['viennas', 'Viennas (frankfurters)', '1 vienna', 45, 322, 11.7, 2.7, 29.4, 'bls', 'viennas|vienna|frankfurters|frankfurter'],
  ['hot-dog', 'Hot dog (in a bun)', '1 hot dog', 100, 296, 10.8, 23.7, 17.4, 'ls', 'hot dogs|hot dog'],
  ['meat-pie', 'Meat pie', '1 pie', 180, 270, 8, 24, 16, 'ls', 'steak pie|mince pie|chicken pie|meat pie|pie'],
  ['salmon', 'Salmon', '1 fillet', 120, 206, 22.1, 0, 12.3, 'ld', 'salmon'],
  ['tilapia', 'Tilapia', '1 fillet', 120, 128, 26.1, 0, 2.6, 'ld', 'tilapia'],
  ['fried-fish', 'Fried fish (battered)', '1 fillet', 150, 219, 13.5, 16.9, 10.8, 'ld', 'battered fish|fried fish|fish fillet in batter'],
  ['pilchards', 'Sardines or pilchards in tomato sauce', '½ tin', 200, 185, 20.9, 0.5, 10.4, 'ld', 'pilchards|sardines'],
  ['prawns', 'Prawns', '100 g cooked', 100, 99, 24, 0.2, 0.3, 'ld', 'prawns|shrimp'],
  ['fish-fingers', 'Fish fingers', '4 fingers', 100, 277, 11, 21.7, 16.2, 'ld', 'fish fingers|fish sticks'],
  ['tuna-steak', 'Tuna steak (fresh)', '1 steak', 150, 130, 29.1, 0, 0.6, 'd', 'tuna steak|fresh tuna|ahi tuna'],
  ['canned-salmon', 'Tinned salmon', '½ tin', 100, 138, 23.1, 0, 5, 'ls', 'tinned salmon|canned salmon'],
  ['smoked-salmon', 'Smoked salmon', '2 slices', 50, 117, 18.3, 0, 4.3, 'bls', 'smoked salmon|lox'],
  ['mackerel', 'Mackerel', '1 fillet', 100, 262, 23.9, 0, 17.8, 'ld', 'smoked mackerel|mackerel'],
  ['trout', 'Trout', '1 fillet', 120, 168, 23.8, 0, 7.4, 'ld', 'rainbow trout|trout'],
  ['kippers', 'Kippers (smoked herring)', '1 kipper', 100, 217, 24.6, 0, 12.4, 'bld', 'kippers|kipper|smoked herring|herring'],
  ['snapper', 'Snapper', '1 fillet', 150, 128, 26.3, 0, 1.7, 'd', 'red snapper|snapper|sea bream|bream'],
  ['catfish', 'Catfish', '1 fillet', 150, 144, 18.4, 0, 7.2, 'd', 'catfish'],
  ['swordfish', 'Swordfish', '1 steak', 150, 172, 23.4, 0, 7.9, 'd', 'swordfish'],
  ['sole', 'Sole or flounder', '1 fillet', 120, 86, 15.2, 0, 2.4, 'd', 'sole|flounder|plaice'],
  ['anchovies', 'Anchovies (in oil)', '5 anchovies', 20, 210, 28.9, 0, 9.7, 'ls', 'anchovies|anchovy'],
  ['calamari', 'Calamari (grilled)', '1 cup', 150, 155, 19.4, 3.8, 6.2, 'ld', 'grilled calamari|calamari|squid'],
  ['fried-calamari', 'Fried calamari', '1 cup', 150, 234, 13.8, 14.1, 13.2, 'ld', 'fried calamari|calamari rings|fried squid'],
  ['mussels', 'Mussels', '1 cup (no shells)', 150, 109, 15.1, 4.7, 2.8, 'ld', 'mussels|mussel'],
  ['crab', 'Crab', '100 g cooked', 100, 115, 23.7, 0, 1.5, 'ld', 'crab meat|crab legs|crab'],
  ['lobster', 'Lobster', '100 g cooked', 100, 89, 19, 0, 0.9, 'd', 'lobster tail|lobster'],
  ['crayfish', 'Crayfish (rock lobster)', '100 g cooked', 100, 143, 26.4, 3.1, 1.9, 'd', 'rock lobster|spiny lobster|crayfish'],
  ['tofu', 'Tofu', '100 g', 100, 144, 17.3, 2.8, 8.7, 'ld', 'tofu'],
  ['tempeh', 'Tempeh', '100 g', 100, 195, 19.9, 7.6, 11.4, 'ld', 'tempeh'],
  ['edamame', 'Edamame', '½ cup', 75, 121, 11.9, 8.9, 5.2, 'ls', 'edamame'],
  ['falafel', 'Falafel', '3 balls', 51, 333, 13.3, 31.8, 17.8, 'l', 'falafels|falafel'],
  ['paneer', 'Paneer', '50 g', 50, 299, 15.9, 22.5, 15.5, 'ld', 'paneer'],
  ['chickpeas', 'Chickpeas', '½ cup cooked', 82, 164, 8.9, 27.4, 2.6, 'ld', 'chickpeas|chick peas'],
  ['kidney-beans', 'Kidney beans', '½ cup cooked', 89, 127, 8.7, 22.8, 0.5, 'ld', 'kidney beans|red beans'],
  ['black-beans', 'Black beans', '½ cup cooked', 86, 132, 8.9, 23.7, 0.5, 'ld', 'black beans'],
  ['refried-beans', 'Refried beans', '½ cup', 120, 90, 5, 13.6, 2, 'ld', 'refried beans'],
  ['butter-beans', 'Butter beans (lima beans)', '½ cup cooked', 90, 115, 7.8, 20.9, 0.4, 'ld', 'butter beans|lima beans'],
  ['white-beans', 'White beans (cannellini, haricot)', '½ cup cooked', 90, 139, 9.7, 25.1, 0.3, 'ld', 'cannellini beans|cannellini|white beans|haricot beans|navy beans'],
  ['pinto-beans', 'Pinto beans', '½ cup cooked', 86, 143, 9, 26.2, 0.7, 'ld', 'pinto beans|pinto'],
  ['sugar-beans', 'Sugar beans (borlotti)', '½ cup cooked', 90, 136, 9.3, 24.5, 0.5, 'ld', 'sugar beans|borlotti beans|borlotti|cranberry beans|roman beans'],
  ['black-eyed-peas', 'Black-eyed peas (cowpeas)', '½ cup cooked', 86, 116, 7.7, 20.8, 0.5, 'ld', 'black-eyed peas|black eyed peas|black eyed beans|blackeye beans|cowpeas'],
  ['split-peas', 'Split peas', '½ cup cooked', 98, 118, 8.3, 21.1, 0.4, 'ld', 'yellow split peas|green split peas|split peas|split pea'],
  ['mung-beans', 'Mung beans', '½ cup cooked', 100, 105, 7, 19.1, 0.4, 'ld', 'mung beans|moong dal|moong|green gram'],
  ['broad-beans', 'Broad beans (fava)', '½ cup cooked', 85, 110, 7.6, 19.6, 0.4, 'ld', 'broad beans|fava beans|ful medames'],
  ['soybeans', 'Soybeans', '½ cup cooked', 86, 172, 18.2, 8.4, 9, 'ld', 'soybeans|soya beans|soy beans'],
  ['adzuki', 'Adzuki beans', '½ cup cooked', 115, 128, 7.5, 24.8, 0.1, 'ld', 'adzuki beans|azuki beans|adzuki'],
  ['pigeon-peas', 'Pigeon peas', '½ cup cooked', 84, 121, 6.8, 23.2, 0.4, 'ld', 'pigeon peas|gungo peas|toor dal|gandules'],
  ['dal', 'Dal (lentil curry)', '1 cup', 240, 145, 8.6, 19.2, 4.3, 'ld', 'dhal|dal|daal'],
  ['chili', 'Chili con carne', '1 cup', 250, 107, 5.8, 13.1, 3.5, 'ld', 'chili con carne|chilli con carne|chili|chilli'],
  ['burrito', 'Burrito', '1 burrito', 220, 298, 8.7, 39, 11.9, 'ld', 'burritos|burrito'],
  ['taco', 'Taco', '1 taco', 100, 246, 15.3, 15.6, 13.6, 'ld', 'tacos|taco'],
  ['quesadilla', 'Quesadilla', '1 quesadilla', 150, 294, 15.1, 24, 15.2, 'ld', 'quesadillas|quesadilla'],
  ['nachos', 'Nachos with cheese', '1 plate', 200, 343, 4.3, 34.9, 21.5, 'lds', 'nachos'],
  ['fried-rice', 'Fried rice', '1 cup', 198, 174, 3.8, 32.5, 3.2, 'ld', 'fried rice'],
  ['instant-noodles', 'Instant noodles', '1 packet', 85, 440, 10.2, 60.3, 17.6, 'ld', 'instant noodles|2 minute noodles|ramen noodles|maggi'],
  ['ramen', 'Ramen bowl', '1 bowl', 450, 127, 7.1, 13.9, 4.6, 'ld', 'ramen'],
  ['egg-noodles', 'Egg noodles', '1 cup cooked', 160, 138, 4.5, 25.2, 2.1, 'ld', 'egg noodles|noodles'],
  ['rice-noodles', 'Rice noodles', '1 cup cooked', 176, 108, 1.8, 24, 0.2, 'ld', 'rice noodles'],
  ['pad-thai', 'Pad thai', '1 plate', 300, 154, 8.1, 14.4, 7.5, 'ld', 'pad thai'],
  ['sushi', 'Sushi', '6 pieces', 180, 94, 2.9, 18.4, 0.7, 'ld', 'sushi'],
  ['biryani', 'Chicken biryani', '1 plate', 300, 104, 7.2, 13.6, 2.4, 'ld', 'chicken biryani|biryani|breyani'],
  ['lasagne', 'Lasagne', '1 portion', 250, 139, 7.5, 16.2, 5, 'ld', 'lasagne|lasagna'],
  ['spag-bol', 'Spaghetti bolognese', '1 plate', 350, 121, 5.8, 16.4, 3.6, 'ld', 'spaghetti bolognese|spag bol|spaghetti with meat sauce|bolognese'],
  ['mac-cheese', 'Macaroni and cheese', '1 cup', 200, 223, 8.7, 23.1, 10.5, 'ld', 'macaroni and cheese|mac and cheese|mac n cheese'],
  ['gyro', 'Gyro or doner kebab', '1 wrap', 200, 184, 11.2, 18.8, 6.8, 'ld', 'doner kebab|shawarma|souvlaki|kebab|gyro'],
  ['grilled-cheese', 'Toasted cheese sandwich', '1 sandwich', 116, 343, 11, 28.1, 20.8, 'l', 'toasted cheese|grilled cheese|cheese toastie|toastie'],
  ['pbj', 'Peanut butter and jam sandwich', '1 sandwich', 112, 361, 11.4, 45.2, 16.6, 'ls', 'peanut butter and jam sandwich|peanut butter sandwich|pb&j'],
  ['mash', 'Mashed potato', '1 cup', 210, 114, 2.1, 17.6, 4.1, 'ld', 'mashed potatoes|mashed potato|mash'],
  ['roast-potatoes', 'Roast potatoes', '4 pieces', 150, 126, 1.9, 20.4, 4.2, 'ld', 'roast potatoes|roasted potatoes|roast potato'],
  ['potato-salad', 'Potato salad', '½ cup', 125, 143, 2.7, 11.2, 8.2, 'ld', 'potato salad'],
  ['coleslaw', 'Coleslaw', '½ cup', 60, 117, 0.9, 10.4, 8, 'ld', 'coleslaw|slaw'],
  ['couscous', 'Couscous', '1 cup cooked', 157, 111, 3.8, 23.1, 0.2, 'ld', 'couscous'],
  ['quinoa', 'Quinoa', '1 cup cooked', 185, 120, 4.4, 21.3, 1.9, 'ld', 'quinoa'],
  ['roll', 'Bread roll', '1 roll', 50, 279, 9.8, 50.1, 3.9, 'bls', 'bread roll|hamburger roll|roll|bun'],
  ['mielie', 'Corn on the cob', '1 cob', 100, 96, 3.4, 18.6, 1.5, 'ld', 'corn on the cob|mielies|mielie|sweetcorn|corn'],
  ['peas', 'Peas', '½ cup', 80, 78, 5.2, 14.3, 0.3, 'ld', 'green peas|peas'],
  ['green-beans', 'Green beans', '1 cup', 125, 35, 1.9, 7.9, 0.3, 'ld', 'green beans'],
  ['butternut', 'Butternut', '1 cup', 205, 40, 0.9, 10.5, 0.1, 'ld', 'butternut squash|butternut'],
  ['pumpkin', 'Pumpkin', '1 cup', 245, 20, 0.7, 4.9, 0.1, 'ld', 'pumpkin'],
  ['spinach', 'Spinach', '1 cup cooked', 180, 23, 3, 3.8, 0.3, 'ld', 'spinach|morogo'],
  ['cabbage', 'Cabbage', '1 cup cooked', 150, 23, 1.3, 5.5, 0.1, 'ld', 'cabbage'],
  ['cauliflower', 'Cauliflower', '1 cup cooked', 124, 23, 1.8, 4.1, 0.5, 'ld', 'cauliflower'],
  ['zucchini', 'Baby marrow (zucchini)', '1 cup cooked', 180, 15, 1.1, 2.7, 0.4, 'ld', 'baby marrows|baby marrow|courgettes|courgette|zucchini'],
  ['eggplant', 'Brinjal (eggplant)', '1 cup cooked', 99, 35, 0.8, 8.7, 0.2, 'ld', 'brinjal|aubergine|eggplant'],
  ['pepper', 'Sweet pepper', '1 pepper', 119, 26, 1, 6, 0.3, 'ld', 'bell peppers|bell pepper|green pepper|red pepper|peppers|capsicum'],
  ['onion', 'Onion (cooked)', '½ cup', 105, 44, 1.4, 10.2, 0.2, 'ld', 'fried onions|onions|onion'],
  ['kale', 'Kale', '1 cup cooked', 118, 36, 2.9, 5.3, 1.2, 'ld', 'kale'],
  ['asparagus', 'Asparagus', '6 spears', 90, 22, 2.4, 4.1, 0.2, 'ld', 'asparagus'],
  ['brussels', 'Brussels sprouts', '1 cup', 156, 36, 2.5, 7.1, 0.5, 'ld', 'brussels sprouts|brussel sprouts|sprouts'],
  ['mushrooms', 'Mushrooms', '½ cup cooked', 78, 28, 2.2, 5.3, 0.5, 'bld', 'mushrooms|mushroom'],
  ['beetroot', 'Beetroot', '½ cup', 85, 65, 0.8, 16.3, 0.1, 'ld', 'beetroot|beets'],
  ['olives', 'Olives', '10 olives', 44, 116, 0.8, 6, 10.9, 'ls', 'olives|olive'],
  ['mozzarella', 'Mozzarella', '1 handful grated', 30, 299, 22.2, 2.4, 22.1, 'ld', 'mozzarella'],
  ['feta', 'Feta', '30 g', 30, 265, 14.2, 3.9, 21.5, 'ld', 'feta'],
  ['parmesan', 'Parmesan', '1 tablespoon grated', 5, 420, 28.4, 13.9, 27.8, 'ld', 'parmesan'],
  ['sour-cream', 'Sour cream', '2 tablespoons', 24, 198, 2.4, 4.6, 19.4, 'ld', 'sour cream'],
  ['cream', 'Cream', '2 tablespoons', 30, 340, 2.8, 2.8, 36.1, 'bld', 'whipping cream|fresh cream|cream'],
  ['mayo', 'Mayonnaise', '1 tablespoon', 14, 680, 1, 0.6, 74.8, 'bl', 'mayonnaise|mayo'],
  ['oil', 'Cooking oil', '1 tablespoon', 14, 884, 0, 0, 100, 'ld', 'olive oil|cooking oil|sunflower oil|oil'],
  ['ketchup', 'Ketchup (tomato sauce)', '1 tablespoon', 17, 101, 1, 27.4, 0.1, 'ld', 'tomato sauce|ketchup'],
  ['bbq-sauce', 'Barbecue sauce', '1 tablespoon', 17, 172, 0.8, 40.8, 0.6, 'ld', 'barbecue sauce|bbq sauce'],
  ['soy-sauce', 'Soy sauce', '1 tablespoon', 16, 53, 8.1, 4.9, 0.6, 'ld', 'soy sauce'],
  ['ranch', 'Creamy salad dressing', '1 tablespoon', 15, 430, 1.3, 5.9, 44.5, 'ld', 'ranch dressing|creamy dressing|ranch'],
  ['vinaigrette', 'Vinaigrette dressing', '1 tablespoon', 15, 240, 0.4, 12.1, 21.1, 'ld', 'vinaigrette|italian dressing|salad dressing'],
  ['pesto', 'Pesto', '1 tablespoon', 16, 426, 5, 6.1, 42.4, 'ld', 'pesto'],
  ['gravy', 'Gravy', '¼ cup', 60, 53, 3.8, 4.8, 2.4, 'ld', 'gravy'],
  ['mustard', 'Mustard', '1 teaspoon', 5, 60, 3.7, 5.8, 3.3, 'ld', 'mustard'],
  ['hummus', 'Hummus', '2 tablespoons', 30, 237, 7.8, 15, 17.8, 'ls', 'hummus|houmous'],
  ['guacamole', 'Guacamole', '2 tablespoons', 30, 155, 1.9, 8.4, 14.2, 'ls', 'guacamole|guac'],
  ['salsa', 'Salsa', '2 tablespoons', 32, 29, 1.5, 6.6, 0.2, 'ls', 'salsa'],
  // Snacks & drinks
  ['nuts', 'Nuts', '1 handful', 30, 607, 20, 22, 54, 's', 'mixed nuts|nuts'],
  ['peanuts', 'Peanuts', '1 handful', 30, 567, 26, 16, 49, 's', 'peanuts'],
  ['crisps', 'Crisps (potato chips)', '1 small packet', 36, 536, 7, 53, 34, 's', 'packet of chips|crisps|simba|niknaks'],
  ['chocolate', 'Chocolate', '1 bar', 50, 535, 7.7, 59, 30, 's', 'chocolate bar|chocolate'],
  ['biscuit', 'Biscuit (cookie)', '1 biscuit', 12, 480, 6, 66, 21, 's', 'biscuits|biscuit|cookies|cookie'],
  ['muffin', 'Muffin', '1 muffin', 113, 377, 5, 54, 16, 'bs', 'muffin'],
  ['shake', 'Protein shake', '1 scoop', 30, 400, 78, 8, 6, 'bs', 'protein shake|whey|shake'],
  ['protein-bar', 'Protein bar', '1 bar', 60, 350, 33, 40, 10, 's', 'protein bar'],
  ['popcorn', 'Popcorn', '3 cups', 24, 387, 13, 78, 4.5, 's', 'popcorn'],
  ['cooldrink', 'Cola', '1 can', 330, 42, 0, 10.6, 0, 's', 'cool drink|cooldrink|coke|cola|soda|fizzy drink', 'ml'],
  ['beer', 'Beer', '1 can', 340, 43, 0.5, 3.6, 0, 's', 'beer', 'ml'],
  ['wine', 'Wine', '1 glass', 150, 83, 0.1, 2.6, 0, 's', 'wine', 'ml'],
  ['mango', 'Mango', '1 cup', 165, 60, 0.8, 15, 0.4, 'bs', 'mangoes|mango'],
  ['pear', 'Pear', '1 medium', 178, 57, 0.4, 15.2, 0.1, 's', 'pears|pear'],
  ['pineapple', 'Pineapple', '1 cup', 165, 50, 0.5, 13.1, 0.1, 's', 'pineapple'],
  ['watermelon', 'Watermelon', '1 cup', 152, 30, 0.6, 7.5, 0.1, 's', 'watermelon'],
  ['melon', 'Melon (cantaloupe)', '1 cup', 160, 34, 0.8, 8.2, 0.2, 'bs', 'spanspek|cantaloupe|rockmelon|melon'],
  ['naartjie', 'Mandarin (naartjie)', '1 mandarin', 88, 53, 0.8, 13.3, 0.3, 's', 'naartjies|naartjie|nartjie|mandarins|mandarin|tangerines|tangerine|clementine'],
  ['peach', 'Peach', '1 medium', 150, 39, 0.9, 9.5, 0.2, 's', 'peaches|peach'],
  ['kiwi', 'Kiwi fruit', '1 kiwi', 69, 61, 1.1, 14.7, 0.5, 'bs', 'kiwi fruit|kiwifruit|kiwi'],
  ['cherries', 'Cherries', '1 cup', 154, 63, 1.1, 16, 0.2, 's', 'cherries|cherry'],
  ['plum', 'Plum', '1 plum', 66, 46, 0.7, 11.4, 0.3, 's', 'plums|plum'],
  ['papaya', 'Papaya (pawpaw)', '1 cup', 145, 43, 0.5, 10.8, 0.3, 'bs', 'papaya|pawpaw'],
  ['grapefruit', 'Grapefruit', '½ grapefruit', 123, 42, 0.8, 10.7, 0.1, 'b', 'grapefruit'],
  ['raspberries', 'Raspberries', '1 cup', 123, 52, 1.2, 11.9, 0.7, 'bs', 'raspberries|raspberry'],
  ['blackberries', 'Blackberries', '1 cup', 144, 43, 1.4, 9.6, 0.5, 'bs', 'blackberries|blackberry'],
  ['apricot', 'Apricot', '1 apricot', 35, 48, 1.4, 11.1, 0.4, 's', 'apricots|apricot'],
  ['dried-apricots', 'Dried apricots', '1 handful', 30, 241, 3.4, 62.6, 0.5, 's', 'dried apricots|dried fruit'],
  ['lychee', 'Litchis (lychees)', '10 litchis', 100, 66, 0.8, 16.5, 0.4, 's', 'litchis|litchi|lychees|lychee'],
  ['guava', 'Guava', '1 guava', 55, 68, 2.5, 14.3, 0.9, 's', 'guavas|guava'],
  ['pomegranate', 'Pomegranate seeds', '½ cup', 87, 83, 1.7, 18.7, 1.2, 'bs', 'pomegranate'],
  ['figs', 'Fig', '1 fig', 50, 74, 0.8, 19.2, 0.3, 's', 'figs|fig'],
  ['raisins', 'Raisins', '1 handful', 30, 299, 3.3, 79.3, 0.2, 's', 'raisins|sultanas'],
  ['dates', 'Dates', '3 dates', 24, 282, 2.5, 75, 0.4, 's', 'dates'],
  ['almonds', 'Almonds', '1 handful', 28, 579, 21.1, 21.6, 49.9, 's', 'almonds|almond'],
  ['cashews', 'Cashews', '1 handful', 28, 553, 18.2, 30.2, 43.9, 's', 'cashew nuts|cashews|cashew'],
  ['walnuts', 'Walnuts', '1 handful', 28, 654, 15.2, 13.7, 65.2, 's', 'walnuts|walnut'],
  ['trail-mix', 'Trail mix', '¼ cup', 38, 462, 13.8, 44.9, 29.4, 's', 'trail mix|student mix'],
  ['sunflower-seeds', 'Sunflower seeds', '2 tablespoons', 18, 582, 19.3, 24.1, 49.8, 's', 'sunflower seeds'],
  ['pumpkin-seeds', 'Pumpkin seeds', '2 tablespoons', 18, 574, 29.8, 14.7, 49, 's', 'pumpkin seeds|pepitas'],
  ['chia', 'Chia seeds', '1 tablespoon', 12, 486, 16.5, 42.1, 30.7, 'bs', 'chia seeds|chia'],
  ['almond-butter', 'Almond butter', '1 tablespoon', 16, 614, 21, 18.8, 55.5, 'bs', 'almond butter'],
  ['jerky', 'Beef jerky', '1 small bag (30 g)', 30, 410, 33.2, 11, 25.6, 's', 'beef jerky|jerky'],
  ['pretzels', 'Pretzels', '1 handful', 30, 384, 10, 80.4, 2.9, 's', 'pretzels|pretzel'],
  ['tortilla-chips', 'Tortilla chips', '1 handful', 28, 472, 7.1, 67.8, 20.7, 's', 'tortilla chips|doritos'],
  ['rice-cakes', 'Rice cakes', '2 cakes', 18, 387, 8.2, 81.5, 2.8, 's', 'rice cakes|rice cake'],
  ['crackers', 'Crackers', '3 crackers', 25, 455, 7.3, 70.7, 16.4, 's', 'provita|crackers|cracker'],
  ['dark-chocolate', 'Dark chocolate', '1 row (20 g)', 20, 598, 7.8, 45.9, 42.6, 's', 'dark chocolate'],
  ['ice-cream', 'Ice cream', '1 scoop', 66, 221, 3.6, 26.4, 11.3, 's', 'ice cream|icecream'],
  ['frozen-yoghurt', 'Frozen yoghurt', '½ cup', 72, 159, 4, 24.2, 5.6, 's', 'frozen yoghurt|frozen yogurt|froyo'],
  ['donut', 'Doughnut', '1 doughnut', 60, 421, 6.1, 47.9, 22.7, 'bs', 'doughnuts|doughnut|donuts|donut'],
  ['cake', 'Chocolate cake', '1 slice', 64, 389, 3.5, 52.8, 20.1, 's', 'chocolate cake|cake'],
  ['cheesecake', 'Cheesecake', '1 slice', 80, 321, 5.5, 25.5, 22.5, 's', 'cheesecake'],
  ['brownie', 'Brownie', '1 brownie', 56, 405, 4.8, 63.9, 16.3, 's', 'brownies|brownie'],
  ['apple-pie', 'Apple pie', '1 slice', 125, 237, 1.9, 34, 11, 's', 'apple pie'],
  ['custard', 'Custard', '½ cup', 140, 97, 5.1, 11, 3.6, 's', 'custard'],
  ['sweets', 'Sweets (gummies)', '1 handful', 30, 396, 0, 98.9, 0, 's', 'jelly sweets|gummy bears|gummies|sweets|candy'],
  ['milkshake', 'Milkshake', '1 glass', 300, 112, 3.9, 17.8, 3, 's', 'milkshakes|milkshake|milk shake', 'ml'],
  ['smoothie', 'Fruit smoothie', '1 glass', 300, 66, 2.3, 12, 1.1, 'bs', 'fruit smoothie|smoothie', 'ml'],
  ['choc-milk', 'Chocolate milk', '1 glass', 250, 76, 3, 12.1, 1.9, 'bs', 'chocolate milk|choc milk|milo', 'ml'],
  ['apple-juice', 'Apple juice', '1 glass', 250, 46, 0.1, 11.3, 0.1, 'bs', 'apple juice', 'ml'],
  ['coconut-water', 'Coconut water', '1 glass', 250, 19, 0.7, 3.7, 0.2, 's', 'coconut water', 'ml'],
  ['diet-cola', 'Diet or zero sugar cola', '1 can', 330, 2, 0.1, 0.3, 0, 's', 'coke zero|diet coke|coke light|pepsi max|diet cola|zero sugar', 'ml'],
  ['soda', 'Lemon or orange soda', '1 can', 330, 48, 0, 12.3, 0, 's', 'lemonade|sprite|fanta|orange soda|lemon soda', 'ml'],
  ['sports-drink', 'Sports drink', '1 bottle', 500, 26, 0, 6.4, 0, 's', 'sports drink|powerade|gatorade|energade', 'ml'],
  ['iced-tea', 'Iced tea (sweetened)', '1 bottle', 500, 45, 0, 10.8, 0.2, 's', 'iced tea|ice tea', 'ml'],
  ['cider', 'Cider', '1 can', 330, 56, 0, 5.9, 0, 's', 'cider|savanna|hunters', 'ml'],
  ['spirits', 'Spirits (vodka, whisky, gin, rum)', '1 shot', 25, 231, 0, 0, 0, 's', 'whisky|whiskey|vodka|brandy|gin|rum|tequila|shot', 'ml'],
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
  ...(LOCAL.has(id) ? { local: true } : {}),
}));

/** Over a thousand more foods (dishes, drinks, raw meat and fish, dry grains...) that only show up when
 *  searched for by name. Never suggested: they have no meals they're good for. */
export const MORE_FOODS: CommonFood[] = MORE_ROWS.map(([id, name, portion, g, kcal, protein, carbs, fat, unit, alcohol]) => ({
  id,
  name,
  portion,
  g,
  unit: unit ?? 'g',
  kcal,
  protein,
  carbs,
  fat,
  when: '',
  words: [],
  ...(alcohol ? { alcohol } : {}),
}));

const BY_ID = new Map([...COMMON_FOODS, ...MORE_FOODS].map(f => [f.id, f]));
/** A built-in food: one of the everyday foods or the more foods. */
export const commonById = (id: string) => BY_ID.get(id);

/** Does this everyday food match what was typed (its name, or what people call it, e.g. "drumstick", "wors")? `term` is lower case. */
export const commonMatches = (f: CommonFood, term: string) => f.name.toLowerCase().includes(term) || f.words.some(w => w.includes(term));

/** Lower case, no accents or punctuation: "Crêpe, plain" -> "crepe plain". */
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();

// Different words for the same food around the world: searching one finds the others.
const SAME = [
  ['mince', 'ground', 'minced'],
  ['courgette', 'zucchini', 'baby marrow'],
  ['aubergine', 'eggplant', 'brinjal'],
  ['coriander', 'cilantro', 'dhania'],
  ['prawn', 'shrimp'],
  ['crisps', 'chips'],
  ['chips', 'fries'],
  ['biscuit', 'cookie'],
  ['sweets', 'candy'],
  ['yoghurt', 'yogurt'],
  ['rocket', 'arugula'],
  ['spring onion', 'green onion', 'scallion'],
  ['beetroot', 'beet'],
  ['capsicum', 'bell pepper', 'sweet pepper'],
  ['maize', 'corn', 'mealie', 'mielie'],
  ['naartjie', 'mandarin', 'tangerine', 'clementine'],
  ['chilli', 'chili'],
  ['soft drink', 'soda', 'fizzy drink', 'cooldrink', 'cool drink'],
  ['sosatie', 'kebab', 'skewer'],
  ['shawarma', 'gyro', 'doner'],
  ['marmite', 'vegemite', 'bovril', 'yeast extract'],
  ['rooibos', 'herbal tea'],
  ['candy floss', 'cotton candy'],
  ['ice lolly', 'popsicle', 'ice pop'],
  ['mangetout', 'snow peas', 'mange tout'],
  ['chickpea', 'garbanzo'],
  ['swede', 'rutabaga'],
  ['icing sugar', 'powdered sugar'],
  ['cornflour', 'cornstarch'],
  ['double cream', 'heavy cream'],
  ['fillet', 'tenderloin'],
].map(g => g.map(plain));

/** What was typed, plus the same words said other ways ("courgette" also looks for "zucchini"). */
function sayings(q: string): string[] {
  const out = [q];
  for (const group of SAME) {
    for (const w of group) {
      const at = new RegExp(`(^| )${w}( |$)`);
      if (!at.test(q)) continue;
      for (const other of group) if (other !== w) for (const s of [...out]) out.push(s.replace(at, `$1${other}$2`));
      break;
    }
    if (out.length > 16) break;
  }
  return [...new Set(out)];
}

/** Does a typed word match a word of the name? "chick" matches "chicken"; "eggs" matches "egg"; "berries" matches "berry". */
const wordMatch = (t: string, w: string) => w.startsWith(t) || (t.startsWith(w) && /^(s|es)$/.test(t.slice(w.length))) || (t.endsWith('ies') && t.slice(0, -3) + 'y' === w);

const searchText = new Map<string, { name: string; words: string[]; all: string[] }>();
function textOf(f: CommonFood) {
  let t = searchText.get(f.id);
  if (!t) {
    const name = plain(f.name);
    const words = f.words.map(plain);
    t = { name, words, all: [...new Set([...name.split(' '), ...words.join(' ').split(' ')])].filter(Boolean) };
    searchText.set(f.id, t);
  }
  return t;
}

/** How well a food matches one way of saying the search (lower is better; undefined: no match). */
function score(f: CommonFood, q: string): number | undefined {
  const t = textOf(f);
  if (t.name.startsWith(q)) return 0;
  if (t.name.includes(' ' + q)) return 1;
  if (t.words.some(w => w.startsWith(q))) return 2;
  if (t.name.includes(q) || t.words.some(w => w.includes(q))) return 3;
  // Every typed word somewhere in the name or what it's called, in any order: "thigh chicken".
  const typed = q.split(' ');
  if (typed.every(tw => t.all.some(w => wordMatch(tw, w)))) return 4;
  return undefined;
}

/**
 * Built-in foods for a search, best first: the everyday foods (at most 12), then the more foods. Within
 * each: names that start with what was typed, then names with it at the start of a word, then other
 * names for the food, then all the typed words in any order. Everyday foods keep their own order;
 * of the more foods, shorter names first ("Latte" before "Latte, skim milk").
 * `everyday: false` gives only the more foods.
 */
export function findFoods(query: string, limit = 30, everyday = true): CommonFood[] {
  const q = plain(query);
  if (q.length < 2) return [];
  const ways = sayings(q);
  const ranked = (list: CommonFood[], shortFirst: boolean) =>
    list
      .map((f, i) => {
        let best: number | undefined;
        for (const w of ways) {
          const s = score(f, w);
          if (s !== undefined && (best === undefined || s < best)) best = s;
        }
        return { f, i, s: best };
      })
      .filter((x): x is { f: CommonFood; i: number; s: number } => x.s !== undefined)
      .sort((a, b) => a.s - b.s || (shortFirst ? a.f.name.length - b.f.name.length : 0) || a.i - b.i)
      .map(x => x.f);
  const first = everyday ? ranked(COMMON_FOODS, false).slice(0, 12) : [];
  return [...first, ...ranked(MORE_FOODS, true)].slice(0, limit);
}

const MEAL_LETTER: Record<Meal, string> = { breakfast: 'b', lunch: 'l', dinner: 'd', snack: 's' };
export const goodFor = (f: CommonFood, meal: Meal) => f.when.includes(MEAL_LETTER[meal]);

/** Countries where the `local` foods are everyday food. */
export const SOUTHERN_AFRICA = new Set(['ZA', 'NA', 'BW', 'ZW', 'LS', 'SZ']);
/** May this food be suggested to someone in this country (region code like 'ZA'; unknown = yes)? */
export const suggestFor = (f: CommonFood, region: string | null | undefined) => !f.local || !region || SOUTHERN_AFRICA.has(region);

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
