// Eighth batch: Soups .. Turkey, plus removing vague foods (Kyle: no vague generic foods).
import { NAMES } from './rules.mjs';
import { keep } from './rules2.mjs';

// Too vague (values vary a lot by brand or recipe) - left out, like the energy drink.
for (const k of ['Fruit flavored drink', 'Fruit juice drink, with high vitamin C', 'Fruit flavored drink, with high vitamin C, powdered, reconstituted',
  'Fruit punch, made with fruit juice and soda', 'Snack mix', 'Flavored rice mixture', 'Mixed seeds', 'Vegetables, pickled', 'Seaweed, raw',
  'Topping, fruit', 'Liqueur', 'Fruit punch, alcoholic'])
  NAMES[k] = '';
NAMES['Seafood sauce'] = 'Seafood sauce (Marie Rose)';

keep('Soups, broth-based', {
  'Soup, beef': 'Beef and vegetable soup',
  'Soup, broth': 'Broth or stock, clear',
  'Soup, chicken': 'Chicken soup',
  'Soup, fish or shrimp': 'Fish soup',
  'Soup, bean': 'Bean soup',
  'Soup, split pea, with meat': 'Pea and ham soup',
  'Soup, lentil': 'Lentil soup',
  'Soup, chicken noodle': 'Chicken noodle soup',
  'Soup, tortilla': 'Tortilla soup',
  'Soup, tomato': 'Tomato soup',
  'Soup, borscht': 'Borscht (beetroot soup)',
  'Soup, gazpacho': 'Gazpacho',
  'Soup, minestrone': 'Minestrone',
});

keep('Soups, cream-based', {
  'Soup, cream of chicken': 'Cream of chicken soup',
  'Soup, New England clam chowder': 'Clam chowder',
  'Soup, bisque': 'Seafood bisque',
  'Soup, potato': 'Potato soup',
  'Soup, broccoli cheese': 'Broccoli and cheese soup',
  'Soup, pumpkin': 'Pumpkin or butternut soup',
  'Soup, cream of tomato': 'Cream of tomato soup',
  'Soup, cream of mushroom': 'Cream of mushroom soup',
  'Soup, French onion': 'French onion soup',
  'Soup, cream of vegetable': 'Cream of vegetable soup',
});

keep('Soy and meat-alternative products', {
  'Soybean curd, deep fried': 'Tofu, deep fried (tofu puffs)',
  'Textured vegetable protein, dry': 'Soya mince (TVP), dry',
  'Frozen dessert, non-dairy': 'Vegan ice cream',
  'Breakfast link, pattie, or slice, meatless': 'Vegetarian sausage',
  'Chicken, meatless, breaded, fried': 'Vegetarian chicken nuggets or strips',
  'Meatball, meatless': 'Vegetarian meatballs',
  'Veggie burger patty, no bun': 'Veggie burger patty',
});

keep('Soy-based condiments', {
  'Fish sauce': 'Fish sauce',
  'Oyster sauce': 'Oyster sauce',
  Miso: 'Miso paste',
  Natto: 'Natto',
  'Hoisin sauce': 'Hoisin sauce',
  'Teriyaki sauce': 'Teriyaki sauce',
});

keep('Spinach', { 'Spinach, raw': 'Spinach, raw (baby spinach)', 'Spinach, creamed': 'Creamed spinach' });

keep('Sport and energy drinks', {});

keep('Stir-fry and soy-based sauce mixtures', {
  'Steak teriyaki': 'Beef teriyaki',
  'Sweet and sour pork': 'Sweet and sour pork',
  'Chicken or turkey with teriyaki': 'Chicken teriyaki',
  'Sweet and sour chicken or turkey': 'Sweet and sour chicken',
  'Orange chicken': 'Orange chicken',
  'Sesame chicken': 'Sesame chicken',
  'Chicken or turkey and noodles with soy-based sauce': 'Chicken stir-fry with noodles',
  'Chicken or turkey and rice with soy-based sauce': 'Chicken stir-fry with rice',
  'Beef and broccoli': 'Beef and broccoli',
  'Stir fried beef and vegetables in soy sauce': 'Beef stir-fry with vegetables',
  'General Tso chicken': "General Tso's chicken",
  'Moo Goo Gai Pan': 'Chicken stir-fry with vegetables',
  'Kung pao chicken': 'Kung pao chicken',
  'Chicken egg foo yung': 'Egg foo young',
});

keep('Strawberries', {});
keep('String beans', {});

keep('Sugars and honey', {
  "Sugar, white, confectioner's, powdered": 'Icing sugar (powdered sugar)',
  'Sugar, brown': 'Brown sugar',
  'Agave liquid sweetener': 'Agave syrup',
  Molasses: 'Molasses',
});

keep('Tea', {
  'Tea, hot, leaf, black': 'Black tea, no milk',
  'Tea, hot, leaf, green': 'Green tea',
  'Tea, hot, herbal': 'Herbal tea (rooibos, chamomile)',
  'Tea, bubble': 'Bubble tea (boba)',
  'Tea, kombucha': 'Kombucha',
  'Tea, iced, brewed, black, unsweetened': 'Iced tea, unsweetened',
});

keep('Tomato-based condiments', {
  'Salsa, pico de gallo': 'Pico de gallo (fresh salsa)',
  'Steak sauce': 'Brown sauce (steak sauce)',
  'Cocktail sauce': 'Cocktail sauce (ketchup and horseradish)',
});

keep('Tomatoes', { 'Sun-dried tomatoes': 'Sun-dried tomatoes' });

keep('Tortilla, corn, other chips', {
  'Corn chips, plain': 'Corn chips',
  'Cheese flavored corn snacks': 'Cheese puffs (corn snacks)',
  'Tortilla chips, flavored': 'Tortilla chips, flavoured',
  'Shrimp chips': 'Prawn crackers',
  'Vegetable chips': 'Vegetable crisps',
  'Plantain chips': 'Plantain chips',
  'Sweet potato chips': 'Sweet potato crisps',
});

keep('Tortillas', {
  'Tortilla, corn': 'Corn tortilla',
  'Tortilla, whole wheat': 'Wholewheat tortilla wrap',
  'Taco shell, corn': 'Taco shell (hard)',
});

keep('Turkey, duck, other poultry', {
  'Turkey, dark meat, roasted, no skin': 'Turkey, dark meat, roasted',
  'Turkey, light and dark meat, roasted, with skin': 'Roast turkey, with skin',
  'Turkey, drumstick, roasted, with skin': 'Turkey drumstick, roasted',
  'Duck, roasted, with skin': 'Roast duck, with skin',
  'Duck, roasted, no skin': 'Roast duck, no skin',
  'Duck, Peking': 'Peking duck',
  'Quail, cooked': 'Quail, cooked',
});
