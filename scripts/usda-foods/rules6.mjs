// Sixth batch: Pizza .. cereals.
import { keep } from './rules2.mjs';

keep('Pizza', {
  'Pizza, cheese (restaurant) or fast food, thin crust': 'Pizza, cheese, thin crust',
  'Pizza, cheese (restaurant) or fast food, thick crust': 'Pizza, cheese, thick crust (pan)',
  'Pizza with pepperoni (restaurant) or fast food, medium crust': 'Pizza, pepperoni',
  'Pizza with meat other than pepperoni (restaurant) or fast food, medium crust': 'Pizza, meat (sausage, ham or beef)',
  'Pizza, cheese, with vegetables (restaurant) or fast food, medium crust': 'Pizza, vegetarian',
  'Pizza with meat and vegetables (restaurant) or fast food, medium crust': 'Pizza, meat and vegetables (supreme)',
  'Pizza with meat and fruit, medium crust': 'Pizza, Hawaiian (ham and pineapple)',
  'Pizza, cheese, stuffed crust': 'Pizza, stuffed crust',
  'Pizza, cheese, thin crust, frozen': 'Frozen pizza, cheese',
  'Pizza with pepperoni, medium crust, frozen': 'Frozen pizza, pepperoni',
  'Calzone, with meat and cheese': 'Calzone',
});

keep('Plant-based milk', {
  'Soy milk, sweetened': 'Soy milk, sweetened',
  'Almond milk, sweetened': 'Almond milk, sweetened',
  'Rice milk': 'Rice milk',
  'Coconut milk': 'Coconut milk drink (carton)',
  'Coconut milk, used in cooking': 'Coconut milk (canned, for cooking)',
});

keep('Plant-based yogurt', { 'Yogurt, soy': 'Soy yoghurt', 'Yogurt, coconut milk': 'Coconut yoghurt' });

keep('Popcorn', {
  'Popcorn, movie theater, with added butter': 'Popcorn, cinema, with butter',
  'Popcorn, air-popped, no butter added': 'Popcorn, air-popped',
  'Popcorn, popped in oil, no butter added': 'Popcorn, popped in oil',
  'Popcorn, microwave, butter flavored': 'Popcorn, microwave, butter flavour',
  'Popcorn, caramel coated': 'Caramel popcorn',
  'Popcorn, ready-to-eat, kettle': 'Kettle corn (sweet and salty popcorn)',
});

keep('Pork', {
  'Pork, carnitas': 'Carnitas (Mexican pulled pork)',
  'Pork, chop, lean only eaten': 'Pork chop, fat trimmed',
  'Pork, chop, breaded, lean and fat eaten': 'Pork chop, breaded and fried',
  'Pork, steak, lean and fat eaten': 'Pork steak (shoulder steak)',
  'Pork, steak, breaded': 'Pork schnitzel (breaded pork steak)',
  'Pork, cracklings': 'Pork crackling',
  "Pork, pig's feet": "Pig's trotters, cooked",
  'Pork, ham hocks': 'Pork knuckle (ham hock), cooked',
  'Pork skin rinds': 'Pork rinds (pork scratchings)',
});

keep('Potato chips', {
  'Potato chips, barbecue flavored': 'Crisps (potato chips), flavoured',
  'Potato chips, baked, plain': 'Crisps (potato chips), baked',
  'Potato chips, reduced fat': 'Crisps (potato chips), reduced fat',
  'Potato chips, restructured, plain': 'Stackable crisps (restructured potato chips)',
});

keep('Poultry mixed dishes', {
  'Chicken or turkey cacciatore': 'Chicken cacciatore',
  'Turkey with gravy': 'Turkey with gravy',
  'Chicken or turkey with cream sauce': 'Chicken in cream sauce',
  'Chicken or turkey with mushroom sauce': 'Chicken in mushroom sauce',
  'Barbecue chicken': 'BBQ chicken (with sauce)',
  'Chicken curry with rice': 'Chicken curry with rice',
  'Chicken or turkey cordon bleu': 'Chicken cordon bleu',
  'Chicken or turkey parmigiana': 'Chicken parmigiana (chicken parmesan)',
  'Chicken kiev': 'Chicken Kiev',
  'Chicken or turkey and rice, no sauce': 'Chicken and rice',
  'Stew, chicken': 'Chicken stew',
  'Pot pie, chicken': 'Chicken pie (pot pie)',
  'Chicken or turkey shish kabob with vegetables, excluding potatoes': 'Chicken kebab (skewer) with vegetables',
  'Chicken or turkey salad, made with mayonnaise': 'Chicken mayo (chicken salad filling)',
  'Chicken or turkey garden salad, chicken and/or turkey, tomato and/or carrots, other vegetables, no dressing': 'Chicken salad, no dressing',
  'Chicken or turkey caesar garden salad, chicken and/or turkey, lettuce, tomato, cheese, no dressing': 'Chicken Caesar salad, no dressing',
  'Adobo, with rice': 'Chicken adobo with rice',
});

keep('Pretzels/snack mix', {
  'Snack mix': 'Snack mix (cereal, pretzels and nuts)',
  'Pretzels, hard, chocolate coated': 'Chocolate-coated pretzels',
  'Pretzels, soft, ready-to-eat, salted, buttered': 'Soft pretzel',
  'Pretzels, soft, ready-to-eat, cinnamon sugar coated': 'Soft pretzel, cinnamon sugar',
});

keep('Pudding', {
  'Pudding, bread': 'Bread pudding',
  Flan: 'Flan (crème caramel)',
  'Creme brulee': 'Crème brûlée',
  'Pudding, rice': 'Rice pudding',
  'Pudding, tapioca, made from dry mix': 'Tapioca pudding',
  'Pudding, flavors other than chocolate, made from dry mix': 'Pudding, vanilla (instant, made with milk)',
  'Pudding, chocolate, made from dry mix': 'Pudding, chocolate (instant, made with milk)',
  Mousse: 'Chocolate mousse',
  'Dulce de leche': 'Dulce de leche (caramel)',
  'Barfi or Burfi, Indian dessert': 'Barfi (Indian milk sweet)',
  Trifle: 'Trifle',
});

keep('Ramen and Asian broth-based soups', {
  'Soup, pho, with meat': 'Pho (beef noodle soup)',
  'Soup, hot and sour': 'Hot and sour soup',
  'Soup, egg drop': 'Egg drop soup',
  'Soup, miso or tofu': 'Miso soup',
  'Soup, wonton': 'Wonton soup',
});

keep('Ready-to-eat cereal, higher sugar (>21.2g/100g)', {
  'Cereal, O\'s, honey nut': 'Oat rings cereal, honey nut',
  'Cereal, chocolate crispy': 'Chocolate rice cereal',
  'Cereal, cinnamon toast': 'Cinnamon cereal squares',
  'Cereal, fruit rings': 'Fruit rings cereal',
  'Cereal, corn flakes, flavored': 'Frosted cornflakes',
});

keep('Ready-to-eat cereal, lower sugar (=<21.2g/100g)', {
  "Cereal, O's, plain": 'Oat rings cereal, plain',
  'Cereal, rice crispy, plain': 'Puffed rice cereal (crispy rice)',
  'Cereal, bran flakes, plain': 'Bran flakes',
  'Cereal, shredded wheat, plain': 'Shredded wheat',
  'Cereal, shredded wheat, flavored': 'Frosted shredded wheat',
  'Cereal, plain puffs': 'Puffed wheat or rice, plain',
});
