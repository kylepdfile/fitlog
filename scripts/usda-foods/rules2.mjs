// Second batch of hand-made decisions (Fried vegetables onwards).
// keep(category, {exact cleaned name: new name}) - anything in that category not listed is left out.
import { NAMES, ONLY_NAMED } from './rules.mjs';

export const keep = (cat, map) => {
  ONLY_NAMED.add(cat);
  Object.assign(NAMES, map);
};

keep('Fried vegetables', {
  'Yuca fries': 'Cassava (yuca) fries',
  'Sweet potato fries': 'Sweet potato fries',
  'Sweet potato fries, fast food / restaurant': 'Sweet potato fries (restaurant)',
  'Fried eggplant': 'Eggplant (brinjal), fried, breaded',
  'Fried mushrooms': 'Mushrooms, fried, breaded',
  'Fried okra': 'Okra, fried, breaded',
  'Fried onion rings': 'Onion rings',
  'Vegetable tempura': 'Vegetable tempura',
});

keep('Fruit drinks', {
  'Coconut water, sweetened': 'Coconut water, sweetened',
  'Apricot nectar': 'Apricot nectar',
  'Guava nectar': 'Guava nectar',
  'Mango nectar': 'Mango nectar',
  'Peach nectar': 'Peach nectar',
  'Papaya nectar': 'Papaya nectar',
  'Passion fruit nectar': 'Passion fruit nectar',
  'Pear nectar': 'Pear nectar',
  'Soursop, nectar': 'Soursop nectar',
  'Tamarind drink': 'Tamarind drink',
  'Fruit punch, made with fruit juice and soda': 'Fruit punch',
  'Lemonade, fruit juice drink': 'Lemonade',
  'Fruit flavored drink': 'Fruit-flavoured drink (sweetened)',
  'Pina Colada, nonalcoholic': 'Piña colada, non-alcoholic',
  'Cranberry juice drink, with high vitamin C': 'Cranberry juice drink',
  'Fruit juice drink, with high vitamin C': 'Fruit juice drink (sweetened)',
  'Fruit flavored drink, with high vitamin C, powdered, reconstituted': 'Fruit drink from powder, made up',
  'Sugar cane beverage': 'Sugar cane juice',
  'Wine, nonalcoholic': 'Alcohol-free wine',
  'Beer, nonalcoholic': 'Alcohol-free beer',
});

keep('Gelatins, ices, sorbets', {
  'Frozen fruit juice bar': 'Ice lolly, fruit juice',
  Sorbet: 'Sorbet',
  'Gelatin dessert': 'Jelly (gelatin dessert)',
  'Italian Ice': 'Water ice (Italian ice)',
  Popsicle: 'Ice lolly (ice pop)',
  'Snow cone': 'Snow cone (shaved ice)',
});

keep('Grapes', {});

keep('Grits and other cooked cereals', {
  'Grits, regular or quick, made with water': 'Grits, made with water',
  'Grits, with cheese': 'Cheese grits',
  'Cornmeal mush': 'Polenta, soft (cornmeal porridge)',
  'Cream of rice': 'Rice porridge (cream of rice)',
  'Cream of wheat, regular or quick, made with water': 'Semolina porridge (cream of wheat)',
  'Oat bran cereal, cooked': 'Oat bran porridge',
  Upma: 'Upma (semolina)',
  'Hominy, cooked': 'Hominy, cooked',
});

keep('Ground beef', {
  'Beef, ground, patty': 'Beef patty, cooked (no bun)',
  'Veal, ground': 'Veal mince, cooked',
});

keep('Ice cream and frozen dairy desserts', {
  'Frozen yogurt, vanilla': 'Frozen yoghurt',
  'Ice cream, vanilla': 'Ice cream, vanilla',
  'Ice cream, vanilla, with additional ingredients': 'Ice cream with mix-ins (chocolate chips, cookies)',
  'Ice cream, chocolate': 'Ice cream, chocolate',
  'Ice cream, soft serve, vanilla': 'Soft serve ice cream',
  'Gelato, vanilla': 'Gelato',
  'Ice cream bar, vanilla, chocolate coated': 'Ice cream bar, chocolate coated',
  'Ice cream sandwich, vanilla': 'Ice cream sandwich',
  'Ice cream cone, scooped, vanilla': 'Ice cream in a cone',
  'Ice cream cone, soft serve, vanilla': 'Soft serve cone',
  'Ice cream cone, vanilla, prepackaged': 'Ice cream cone, packaged',
  'Ice cream sundae, fruit topping': 'Ice cream sundae, fruit',
  'Banana split': 'Banana split',
  'Ice cream sundae, hot fudge topping': 'Hot fudge sundae',
  'Ice cream sundae, caramel topping': 'Caramel sundae',
  'Light ice cream, vanilla': 'Ice cream, light (reduced fat)',
  'Soft serve, blended with candy or cookies (fast food)': 'Soft serve blended with sweets or cookies (fast food)',
  Fudgesicle: 'Chocolate ice lolly (fudge bar)',
  'Sherbet, all flavors': 'Sherbet',
});

keep('Jams, syrups, toppings', {
  'Pancake syrup': 'Pancake syrup (table syrup)',
  'Chocolate syrup': 'Chocolate syrup',
  'Simple syrup': 'Sugar syrup (simple syrup)',
  'Topping, butterscotch or caramel': 'Caramel sauce',
  'Topping, chocolate': 'Hot fudge sauce',
  'Topping, fruit': 'Fruit topping (dessert sauce)',
  'Chocolate hazelnut spread': 'Chocolate hazelnut spread',
  'Icing, chocolate': 'Chocolate icing (frosting)',
  'Icing, white': 'Vanilla icing (frosting)',
  Marmalade: 'Marmalade',
  'Jam or jelly, fruit juice sweetened': 'Jam, no added sugar',
  'Guava paste': 'Guava paste',
  'Bean paste, sweetened': 'Red bean paste, sweetened',
});

keep('Lamb, goat, game', {
  Goat: 'Goat meat, cooked',
  Rabbit: 'Rabbit, cooked',
  'Venison, steak': 'Venison steak',
  Bison: 'Bison, cooked',
});

keep('Lettuce and lettuce salads', {
  'Romaine lettuce, raw': 'Lettuce, cos (romaine)',
  'Caesar salad, with romaine, no dressing': 'Caesar salad, without dressing',
  'Lettuce, raw': 'Lettuce, iceberg',
  'Lettuce, Boston, raw': 'Lettuce, butterhead',
  'Lettuce, arugula, raw': 'Rocket (arugula)',
  'Mixed salad greens, raw': 'Mixed salad leaves',
  'Lettuce, salad with assorted vegetables including tomatoes and/or carrots, no dressing': 'Garden salad (lettuce, tomato, carrot), no dressing',
  'Lettuce, salad with avocado, tomato, and/or carrots, with or without other vegetables, no dressing': 'Salad with avocado, no dressing',
  'Lettuce, salad with cheese, tomato and/or carrots, with or without other vegetables, no dressing': 'Salad with cheese, no dressing',
  'Lettuce, salad with egg, tomato, and/or carrots, with or without other vegetables, no dressing': 'Salad with egg, no dressing',
  'Lettuce, salad with egg, cheese, tomato, and/or carrots, with or without other vegetables, no dressing': 'Chef salad (egg and cheese), no dressing',
});

keep('Liquor and cocktails', {
  Liqueur: 'Liqueur',
  'Liqueur, cream': 'Cream liqueur',
  'Liqueur, coffee flavored': 'Coffee liqueur',
  'Bloody Mary': 'Bloody Mary',
  Daiquiri: 'Daiquiri',
  'Gelatin shot, alcoholic': 'Jelly shot (alcoholic)',
  'Gin and tonic': 'Gin and tonic',
  Manhattan: 'Manhattan',
  Margarita: 'Margarita',
  Martini: 'Martini',
  Mojito: 'Mojito',
  'Moscow mule': 'Moscow mule',
  'Old fashioned': 'Old fashioned',
  Screwdriver: 'Screwdriver (vodka and orange juice)',
  'Tom Collins': 'Tom Collins',
  'Whiskey sour': 'Whisky sour',
  'Whiskey and soda': 'Whisky and soda',
  'Whiskey and cola': 'Whisky and cola',
  'Whiskey and diet cola': 'Whisky and diet cola',
  'Whiskey and ginger ale': 'Whisky and ginger ale',
  'Rum and cola': 'Rum and cola',
  'Rum and diet cola': 'Rum and diet cola',
  'Pina Colada': 'Piña colada',
  'Brandy and cola': 'Brandy and cola',
  'Vodka and soda': 'Vodka and soda',
  'Vodka and lemonade': 'Vodka and lemonade',
  'Vodka and cola': 'Vodka and cola',
  'Vodka and diet cola': 'Vodka and diet cola',
  'Vodka and energy drink': 'Vodka and energy drink',
  'Vodka and tonic': 'Vodka and tonic',
  'Black Russian': 'Black Russian',
  'White Russian': 'White Russian',
  'Fruit punch, alcoholic': 'Punch (alcoholic)',
  'Mai Tai': 'Mai tai',
  'Tequila Sunrise': 'Tequila sunrise',
  'Long Island iced tea': 'Long Island iced tea',
  'Alcoholic coffee drink': 'Irish coffee (coffee with whisky and cream)',
  'Frozen daiquiri': 'Frozen daiquiri',
  'Frozen margarita': 'Frozen margarita',
});

keep('Liver and organ meats', {
  'Liver, beef': 'Beef liver, cooked',
  'Liver, chicken': 'Chicken livers, cooked',
  'Liver, paste or pate': 'Liver pâté',
  Heart: 'Heart (beef), cooked',
  Kidney: 'Kidney, cooked',
  Tongue: 'Tongue (beef), cooked',
  Chitterlings: 'Intestines (chitterlings), cooked',
  Gizzard: 'Chicken gizzards, cooked',
});

keep('Macaroni and cheese', {
  'Macaroni or noodles with cheese (restaurant)': 'Mac and cheese (restaurant)',
  'Macaroni or noodles with cheese, made from packaged mix': 'Mac and cheese, from a box',
});

keep('Mango and papaya', {});
keep('Margarine', {});

keep('Mashed potatoes and white potato mixtures', {
  'Potato, scalloped': 'Potato bake (scalloped potatoes)',
  'Potato, mashed (fast food), with gravy': 'Mashed potato and gravy (fast food)',
  'Potato, mashed, made with milk, with gravy': 'Mashed potato with gravy',
  'Potato, mashed (restaurant)': 'Mashed potato (restaurant)',
  'Potato, mashed, from dry mix, made with milk': 'Mashed potato, instant (from flakes)',
  'Potato salad with egg, made with mayonnaise': 'Potato salad with egg',
  'Potato salad, German style': 'German potato salad (vinegar and bacon)',
  'Potato salad, made with light mayonnaise': 'Potato salad, light mayonnaise',
  'Potato pancake': 'Potato pancake (latke)',
});

keep('Mayonnaise', {
  'Sandwich spread': 'Sandwich spread (mayonnaise with relish)',
  'Tartar sauce': 'Tartar sauce',
  'Mayonnaise-type salad dressing': 'Salad dressing, mayonnaise-type',
  'Mayonnaise, light': 'Mayonnaise, light',
});

keep('Meat and BBQ sandwiches', {
  'Sloppy joe sandwich, on white bun': 'Sloppy joe',
  'Barbecue beef sandwich, on white bun': 'BBQ beef sandwich',
  'Meatball sandwich or sub': 'Meatball sub',
  'Steak sandwich or sub on white': 'Steak sandwich (steak roll)',
  'Cheese steak sandwich or sub on white': 'Philly cheesesteak',
  'Gyro sandwich': 'Gyro or doner kebab (in pita)',
  'Cuban sandwich': 'Cuban sandwich',
  'Barbecue pork sandwich, on white bun': 'Pulled pork sandwich (BBQ)',
  'Barbecue chicken sandwich, on white bun': 'BBQ chicken sandwich',
});
