// Last pass over the groups sorted first: works on the FINAL names (after all renaming).
// DROP_FINAL: leave out (mostly near-copies of foods the app already has).
// RENAME_FINAL: better final names.

export const DROP_FINAL = new Set([
  // Apples, bananas, juice, bacon
  'Apple', 'Apple pie filling', 'Apple, baked', 'Apple cider', 'Apple juice', 'Banana', 'Banana, baked',
  'Bacon, cooked', 'Turkey bacon, cooked',
  // Beans the app already has (cooked from dry, canned, with butter, fast food, with meat)
  'White beans, cooked from dry, with butter or oil', 'White beans, cooked from dry', 'White beans, canned, with butter or oil', 'White beans, canned',
  'Black beans, cooked from dry, with butter or oil', 'Black beans, cooked from dry', 'Black beans, canned, with butter or oil', 'Black beans, canned',
  'Black beans (fast food)', 'Black beans with meat', 'Fava beans, cooked', 'Lima beans, cooked from dry',
  'Pinto beans, cooked from dry, with butter or oil', 'Pinto beans, cooked from dry', 'Pinto beans, canned, with butter or oil', 'Pinto beans, canned',
  'Pinto beans (fast food)', 'Pinto beans with meat',
  'Kidney beans, cooked from dry, with butter or oil', 'Kidney beans, cooked from dry', 'Kidney beans, canned, with butter or oil', 'Kidney beans, canned',
  'Kidney beans (fast food)', 'Kidney beans with meat', 'Soybeans, cooked', 'Mung beans, cooked', 'Baked beans', 'Baked beans, vegetarian',
  'Beans and tomatoes', 'Beans and tomatoes, with butter or oil', 'Refried beans', 'Refried beans (fast food)', 'Refried beans with meat',
  'Black-eyed peas, cooked', 'Chickpeas, cooked from dry, with butter or oil', 'Chickpeas, cooked from dry', 'Chickpeas, canned, with butter or oil',
  'Chickpeas, canned', 'Split peas, cooked from dry', 'Split peas, cooked from dry, with butter or oil',
  'Lentils, cooked from dry, with butter or oil', 'Lentils, cooked from dry', 'Dal', 'Edamame, cooked',
  // Bean dishes
  'Lentil curry', 'Vegetarian stroganoff', 'Beans and rice (fast food)', 'Kidney beans and rice (fast food)', 'Black beans and rice (fast food)',
  'Pinto beans and rice (fast food)', 'Pinto beans and rice',
  // Beef the app already has
  'Cube steak', 'Ribeye steak', 'Sirloin steak', 'Strip steak (sirloin strip)', 'Strip steak, fat trimmed', 'T-bone steak', 'Fillet steak (tenderloin)',
  'Flank steak', 'Oxtail', 'Beef short ribs', 'Roast beef', 'Pot roast', 'Beef stew meat, cooked', 'Beef brisket', 'Veal chop', 'Barbecue beef, no sauce',
  // Beer
  'Beer', 'Alcoholic malt drink', 'Hard cider',
  // Biscuits and muffins
  'Hush puppy', 'Muffin, chocolate', 'Muffin, whole wheat', 'Muffin, oatmeal', 'Muffin, plain', 'Muffin, pumpkin', 'Pumpkin bread', 'Zucchini bread', 'Corn fritter',
  // Berries
  'Blackberries', 'Blackberries, frozen', 'Blueberries', 'Blueberries, canned', 'Blueberries, frozen', 'Raspberries', 'Raspberries, frozen',
  // Broccoli, butter, cabbage, carrots, corn
  'Broccoli, raw', 'Broccoli, cooked', 'Broccoli, cooked, with butter or oil', 'Butter', 'Honey butter',
  'Cabbage, green, cooked', 'Cabbage, savoy, cooked', 'Chinese cabbage (bok choy), cooked',
  'Carrots, raw', 'Carrots, cooked', 'Carrots, cooked, with butter or oil', 'Sweetcorn, raw', 'Sweetcorn, cooked, with butter or oil',
  // Cakes made from a box (same as bakery ones) and copies
  'Cake or cupcake, chocolate with white icing, from mix', 'Cake or cupcake, chocolate with chocolate icing, from mix',
  'Cake or cupcake, white with white icing, from mix', 'Cake or cupcake, white with chocolate icing, from mix',
  'Chocolate cake with chocolate icing', 'Cheesecake',
  // Chicken (the app already has breast, drumstick, thigh, wings, nuggets, roast chicken)
  'Chicken nuggets', 'Chicken breast, roasted, no skin', 'Chicken breast, baked, with skin (fast food)', 'Chicken breast, baked, no skin (fast food)',
  'Chicken breast, rotisserie, with skin', 'Chicken breast, rotisserie, no skin', 'Chicken breast, grilled, with skin', 'Chicken breast, grilled, no skin',
  'Chicken breast, fried, breaded, skinless', 'Chicken drumstick, roasted, with skin', 'Chicken drumstick, baked, with skin (fast food)',
  'Chicken drumstick, baked, no skin (fast food)', 'Chicken drumstick, rotisserie, with skin', 'Chicken drumstick, grilled, with skin',
  'Chicken drumstick, fried, breaded, with skin (fast food)', 'Chicken drumstick, baked, breaded, with skin', 'Chicken thigh, roasted, with skin',
  'Chicken thigh, baked, with skin (fast food)', 'Chicken thigh, baked, no skin (fast food)', 'Chicken thigh, rotisserie, with skin',
  'Chicken thigh, grilled, with skin', 'Chicken thigh, baked, breaded, with skin', 'Chicken wings, roasted',
  // Citrus
  'Clementine', 'Tangerine', 'Grapefruit', 'Orange', 'Kumquat', 'Orange juice, freshly squeezed', 'Orange juice, bottled or carton',
  'Grapefruit juice, with calcium added', 'Tangerine juice',
  // Official values that don't fit their own protein, carbs and fat (lots of fibre or acid)
  'Oat bran porridge', 'Lemon', 'Lime', 'Lime juice', 'Vinegar', 'Taro leaves, cooked', 'Sun-dried tomatoes', 'Sweetcorn, cooked',
  // Repeats of the app's own foods, or of each other (found by dedupe.mjs).
  'Frozen yoghurt',
  'Parmesan',
  'Parmesan, grated',
  'Paneer',
  'Cottage cheese',
  'English muffin',
  'Brownie',
  'Chocolate hazelnut spread',
  'Dark chocolate',
  'Venison steak',
  'Hamburger',
  'Olive oil',
  'Sunflower oil',
  'Italian dressing',
  'Ranch dressing',
  'Espresso',
  'Lemonade',
  'Egg, raw',
  'Egg, boiled or poached',
  'Egg, fried without fat',
  'Gyro or doner kebab (in pita)',
  'Pad thai, chicken',
  'Doughnut, glazed',
  'Goat meat, cooked',
  'Rabbit, cooked',
  'Beef liver, cooked',
  'Tongue (beef), cooked',
  'Beef patty, cooked (no bun)',
  'Popcorn, air-popped',
  'Pizza, cheese, thin crust',
  'Muffin, blueberry or other fruit',
  'Toasted cheese sandwich (cheddar)',
  'Chicken livers, cooked',
  'Cheeseburger (fast food)',
  'Egg white, cooked',
  'Sweets, sugar free',
  // USDA's numbers don't fit what people mean by the name
  'Alcohol-free beer', // a sweet malt drink, 37 kcal per 100 ml; alcohol-free beers are about 17-28 (scan the can)
  'Alcohol-free wine', // 6 kcal per 100 ml; they're mostly 15-25 (scan the bottle)
  'Crème brûlée', // a milk pudding (under 3 g fat per 100 g); a real one, made with cream, has about 25-30 g
  'Chocolate, sugar free', // sweeteners counted like sugar: more than milk chocolate (labels say about 450-500)
]);

export const RENAME_FINAL = {
  'Chili, vegetarian': 'Vegetarian chilli',
  'Lentil curry with rice': 'Dal (lentil curry) with rice',
  'Soy nuts': 'Roasted soy nuts',
  'Beer, light': 'Light beer',
  'Beer, higher alcohol': 'Strong beer (craft beer, IPA)',
  'Alcoholic malt drink, sweetened': 'Flavoured alcoholic drink (cooler)',
  'Cornbread, homemade': 'Cornbread',
  'Muffin, wheat bran': 'Bran muffin',
  'Cabbage, green, raw': 'Cabbage, raw',
  'Cabbage, red, raw': 'Red cabbage, raw',
  'Cabbage, green, cooked, with butter or oil': 'Cabbage, fried in butter or oil',
  'Cabbage, red, cooked': 'Red cabbage, braised',
  'Chinese cabbage (bok choy), raw': 'Bok choy (Chinese cabbage), raw',
  'Chinese cabbage (bok choy), stir-fried': 'Bok choy (Chinese cabbage), stir-fried',
  'Chicken patty, breaded': 'Chicken patty, breaded (crumbed)',
  'Chicken fillet, breaded': 'Chicken schnitzel (breaded chicken fillet)',
  'Chicken breast, roasted, with skin': 'Chicken breast with skin, roasted',
  'Chicken breast, fried, breaded, with skin': 'Fried chicken breast, breaded',
  'Chicken breast, baked, breaded, with skin': 'Oven-baked chicken breast, breaded',
  'Chicken drumstick, roasted, no skin': 'Chicken drumstick, no skin, roasted',
  'Chicken drumstick, fried, breaded, with skin': 'Fried chicken drumstick, breaded',
  'Chicken thigh, roasted, no skin': 'Chicken thigh, no skin, roasted',
  'Chicken thigh, fried, breaded, with skin': 'Fried chicken thigh, breaded',
  'Lemon': 'Lemon',
  'Egg white, raw': 'Egg white',
  // The app's Polony is the South African one; bologna elsewhere is a little different.
  'Bologna (polony)': 'Bologna',
  'Bologna (polony) sandwich': 'Bologna sandwich',
};
