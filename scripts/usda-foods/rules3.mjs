// Third batch: Meat mixed dishes .. Oatmeal.
import { keep } from './rules2.mjs';

keep('Meat mixed dishes', {
  'Beef burgundy': 'Beef bourguignon',
  'Salisbury steak with gravy': 'Hamburger steak with gravy (Salisbury steak)',
  'Swedish meatballs with cream or white sauce': 'Swedish meatballs in cream sauce',
  'Beef curry with rice': 'Beef curry with rice',
  'Stewed seasoned ground beef, Mexican style': 'Savoury mince (mince in tomato and onion)',
  'Steak tartare': 'Steak tartare',
  'Corned beef hash': 'Corned beef hash',
  'Stewed, seasoned, ground beef with potatoes, Mexican style': 'Mince and potato stew',
  'Beef stroganoff with noodles': 'Beef stroganoff with noodles',
  'Meat loaf made with beef': 'Meatloaf',
  'Beef wellington': 'Beef Wellington',
  'Stew, pork': 'Pork stew',
  "Shepherd's pie": "Shepherd's pie (cottage pie)",
  'Stuffed cabbage rolls with beef and rice': 'Stuffed cabbage rolls',
  'Stuffed grape leaves with beef and rice': 'Stuffed vine leaves (dolmades) with meat',
  'Stew, lamb': 'Lamb stew',
  'Beef shish kabob with vegetables, excluding potatoes': 'Beef kebab (skewer) with vegetables',
  'Pork shish kabob with vegetables, excluding potatoes': 'Pork kebab (skewer) with vegetables',
  'Lamb shish kabob with vegetables, excluding potatoes': 'Lamb kebab (skewer) with vegetables',
  'Liver, beef or calves, and onions': 'Liver and onions',
});

keep('Melons', { 'Honeydew melon': 'Honeydew melon' });

keep('Milk shakes and other dairy drinks', {
  Eggnog: 'Eggnog',
  'Milk shake, fast food, chocolate': 'Milkshake, chocolate (fast food)',
  'Milk shake, fast food, flavors other than chocolate': 'Milkshake, vanilla or strawberry (fast food)',
  'Ice cream soda, flavors other than chocolate': 'Ice cream float (soda with ice cream)',
});

keep('Milk, lowfat', { 'Milk, low fat (1%)': 'Milk, 1% fat', Kefir: 'Kefir' });
keep('Milk, nonfat', {});
keep('Milk, reduced fat', { 'Milk, lactose free, reduced fat (2%)': 'Milk, lactose free' });
keep('Milk, whole', { Buttermilk: 'Buttermilk', 'Goat milk': 'Goat milk', 'Milk, evaporated, whole': 'Evaporated milk' });

keep('Mustard and other condiments', {
  'Worcestershire sauce': 'Worcestershire sauce',
  'Lemon juice, freshly squeezed': 'Lemon juice',
  'Lime juice, freshly squeezed': 'Lime juice',
  Chutney: 'Chutney (fruit chutney)',
  Vinegar: 'Vinegar',
  'Hot Thai sauce': 'Sriracha (hot chilli sauce)',
  'Buffalo sauce': 'Buffalo wing sauce',
  'Garlic, raw': 'Garlic',
  'Peppers, hot, raw': 'Chilli pepper, raw',
  'Yeast extract spread': 'Yeast extract spread',
  Horseradish: 'Horseradish',
  'Honey mustard dip': 'Honey mustard sauce',
  'Hot pepper sauce': 'Hot sauce (pepper sauce)',
  'Wasabi paste': 'Wasabi paste',
  'Horseradish sauce': 'Horseradish sauce',
  'Sweet and sour sauce': 'Sweet and sour sauce',
  'Duck sauce': 'Plum sauce (duck sauce)',
});

keep('Nachos', {
  'Nachos, beef or pork': 'Nachos with beef',
  'Nachos, chicken': 'Nachos with chicken',
  'Nachos, with beans': 'Nachos with beans and cheese',
});

keep('Nutrition bars', {});
keep('Nutritional beverages', {});

keep('Nuts and seeds', {
  'Brazil nuts': 'Brazil nuts',
  Chestnuts: 'Chestnuts, roasted',
  Coconut: 'Coconut, fresh',
  'Coconut, packaged': 'Coconut flakes, sweetened',
  Hazelnuts: 'Hazelnuts',
  'Macadamia nuts': 'Macadamia nuts',
  'Peanuts, boiled': 'Peanuts, boiled',
  'Pecans, unroasted': 'Pecan nuts',
  'Pine nuts': 'Pine nuts',
  'Pistachio nuts, salted': 'Pistachios',
  'Almond paste': 'Almond paste',
  'Cashew butter': 'Cashew butter',
  'Peanut butter, reduced fat': 'Peanut butter, reduced fat',
  'Sesame seeds': 'Sesame seeds',
  Tahini: 'Tahini',
  'Flax seeds': 'Flaxseed (linseed)',
  'Mixed seeds': 'Mixed seeds',
});

keep('Oatmeal', {
  'Oatmeal, regular or quick, made with milk': 'Oats porridge, made with milk',
  'Oatmeal, instant, maple flavored': 'Instant oats, flavoured (sachet)',
});
