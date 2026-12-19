// Fourth batch: Olives .. Pancakes.
import { keep } from './rules2.mjs';

keep('Olives, pickles, pickled vegetables', {
  Sauerkraut: 'Sauerkraut',
  'Beets, pickled': 'Pickled beetroot',
  Kimchi: 'Kimchi',
  'Pickles, dill': 'Gherkins (dill pickles)',
  'Relish, pickle': 'Pickle relish',
  'Ginger root, pickled': 'Pickled ginger (sushi ginger)',
  'Olive tapenade': 'Tapenade (olive paste)',
  'Vegetables, pickled': 'Pickled vegetables, mixed',
});

keep('Onions', {
  'Onions, green, raw': 'Spring onions (green onions)',
  'Onions, raw': 'Onion, raw',
  'Onions, cooked, with butter or oil': 'Onions, fried',
});

keep('Other Mexican mixed dishes', {
  Chilaquiles: 'Chilaquiles',
  'Burrito bowl, beef or pork, with beans and rice': 'Burrito bowl, beef',
  'Burrito bowl, chicken, with beans and rice': 'Burrito bowl, chicken',
  'Burrito bowl, with beans': 'Burrito bowl, vegetarian (beans)',
  'Enchilada, beef': 'Enchilada, beef',
  'Enchilada, chicken': 'Enchilada, chicken',
  'Enchilada, no meat': 'Enchilada, cheese or bean',
  'Tamale, pork': 'Tamale, meat',
  'Chimichanga, meat': 'Chimichanga, beef',
  'Chimichanga, chicken': 'Chimichanga, chicken',
  'Quesadilla, beef or pork': 'Quesadilla, beef',
  'Quesadilla, chicken': 'Quesadilla, chicken',
  'Taquito, beef or pork': 'Taquitos, beef',
  'Taquito, chicken': 'Taquitos, chicken',
  'Fajita, chicken': 'Fajita, chicken',
  'Fajita, beef or pork': 'Fajita, beef',
  'Fajita, shrimp': 'Fajita, prawn',
  'Fajita, vegetable': 'Fajita, vegetable',
  'Pupusa, cheese only': 'Pupusa (cheese)',
  'Chiles rellenos, cheese-filled': 'Chile relleno (cheese-stuffed pepper)',
});

keep('Other dark green vegetables', {
  'Chard, raw': 'Swiss chard, raw',
  'Chard, cooked': 'Swiss chard, cooked',
  'Collards, cooked': 'Collard greens, cooked',
  'Mustard greens, cooked': 'Mustard greens, cooked',
  'Taro leaves, cooked': 'Taro leaves, cooked',
  'Turnip greens, cooked': 'Turnip greens, cooked',
  'Watercress, raw': 'Watercress',
  'Sweet potato, squash, pumpkin, chrysanthemum, or bean leaves, cooked': 'Pumpkin or sweet potato leaves, cooked',
});

keep('Other diet drinks', {});

keep('Other fruit juice', {
  'Fruit juice blend, 100% juice': 'Mixed fruit juice',
  'Cranberry juice, not a blend': 'Cranberry juice, unsweetened',
  'Grape juice': 'Grape juice',
  'Passion fruit juice': 'Passion fruit juice',
  'Pineapple juice': 'Pineapple juice',
  'Pomegranate juice': 'Pomegranate juice',
  'Prune juice': 'Prune juice',
});

keep('Other fruits and fruit salads', {
  'Apricot, canned': 'Apricots, canned',
  Starfruit: 'Starfruit',
  'Dragon fruit': 'Dragon fruit',
  'Passion fruit': 'Passion fruit (granadilla)',
  Persimmon: 'Persimmon (sharon fruit)',
  Tamarind: 'Tamarind pulp',
  'Fruit salad, fresh or raw, excluding citrus fruits, no dressing': 'Fruit salad, fresh',
  'Fruit cocktail, in syrup, canned': 'Fruit cocktail, canned in syrup',
  'Fruit cocktail, juice pack, canned': 'Fruit cocktail, canned in juice',
  'Fruit salad, excluding citrus fruits, with whipped cream': 'Fruit salad with cream',
});

keep('Other red and orange vegetables', {
  'Sweet potato, candied': 'Candied sweet potatoes',
  'Sweet potato, casserole or mashed': 'Sweet potato mash',
  'Spaghetti squash, cooked': 'Spaghetti squash, cooked',
});

keep('Other starchy vegetables', {
  'Plantain, cooked': 'Plantain, boiled',
  'Cassava, cooked': 'Cassava (yuca), cooked',
  'Taro, cooked': 'Taro, cooked',
  Fufu: 'Fufu',
  'Breadfruit, cooked': 'Breadfruit, cooked',
  'Water Chesnut': 'Water chestnuts',
});

keep('Other vegetables and combinations', {
  'Peas and carrots, cooked': 'Peas and carrots, cooked',
  'Alfalfa sprouts, raw': 'Alfalfa sprouts',
  Artichoke: 'Artichoke, cooked',
  'Bean sprouts, raw': 'Bean sprouts',
  'Celery, raw': 'Celery',
  'Fennel bulb, raw': 'Fennel',
  'Jicama, raw': 'Jicama',
  Radish: 'Radishes',
  'Seaweed, raw': 'Seaweed',
  'Snowpeas, raw': 'Mangetout (snow peas)',
  'Bamboo shoots, cooked': 'Bamboo shoots',
  'Bitter melon, cooked': 'Bitter melon (karela), cooked',
  'Cactus, cooked': 'Cactus (nopales), cooked',
  'Christophine, cooked': 'Chayote (christophine), cooked',
  'Lotus root, cooked': 'Lotus root, cooked',
  'Mushrooms, cooked, with butter or oil': 'Mushrooms, fried in butter or oil',
  'Mushroom, Asian, cooked, cooked from dry': 'Shiitake mushrooms, cooked',
  'Okra, cooked': 'Okra, cooked',
  'Parsnips, cooked': 'Parsnips, cooked',
  'Rutabaga, cooked': 'Swede (rutabaga), cooked',
  'Turnip, cooked': 'Turnip, cooked',
  'Peppers and onions, cooked, with butter or oil': 'Fried peppers and onions',
  'Asian stir fry vegetables, cooked, with butter or oil': 'Stir-fried vegetables',
  'Peppers, jalapenos': 'Jalapeños',
});

keep('Pancakes, waffles, French toast', {
  'Crepe, chocolate filled': 'Crêpe with chocolate spread',
  'Crepe, fruit filled': 'Crêpe with fruit',
  'Crepe, plain': 'Crêpe, plain',
  'Pancakes, fruit': 'Pancakes, blueberry or other fruit',
  'Pancakes, chocolate': 'Pancakes, chocolate chip',
  'Pancakes, plain, fast food / restaurant': 'Pancakes (restaurant)',
  'Waffle, plain, fast food / restaurant': 'Waffle (restaurant)',
  'French toast sticks': 'French toast sticks',
  'Chinese pancake': 'Scallion pancake',
  'Dosa, plain': 'Dosa',
  'Dosa, with filling': 'Masala dosa (filled)',
});
