// Seventh batch: Rice dishes .. Soft drinks.
import { NAMES } from './rules.mjs';
import { keep } from './rules2.mjs';

NAMES['Crackers, water'] = 'Water crackers';

keep('Rice mixed dishes', {
  'Biryani with meat': 'Biryani, lamb or beef',
  'Biryani with vegetables': 'Biryani, vegetable',
  'Paella with seafood': 'Paella, seafood',
  'Jambalaya with meat and rice': 'Jambalaya',
  'Cake made with glutinous rice': 'Sticky rice cake (mochi)',
  Idli: 'Idli',
  'Bibimbap, Korean': 'Bibimbap',
  'Dukboki or Tteokbokki, Korean': 'Tteokbokki (spicy rice cakes)',
  'Congee, with meat, poultry, and/or seafood': 'Congee with meat or chicken',
  'Rice, white, with lentils, with butter or oil': 'Rice with lentils',
  'Rice, cooked with coconut milk': 'Coconut rice',
  'Rice, white, with peas and carrots, with butter or oil': 'Vegetable rice (peas and carrots)',
  'Grape leaves stuffed with rice': 'Stuffed vine leaves (dolmades), rice',
  'Rice pilaf': 'Rice pilaf',
  'Flavored rice mixture': 'Flavoured rice (packet, made up)',
  'Spanish rice, with butter or oil': 'Mexican or Spanish rice (tomato rice)',
});

keep('Rice', {
  'Rice, white, cooked, with butter or oil': 'White rice, cooked with butter or oil',
  Congee: 'Congee (rice porridge), plain',
  'Yellow rice, cooked, with butter or oil': 'Yellow rice',
  'Rice, white, cooked, glutinous': 'Sticky rice (glutinous), cooked',
  'Rice, wild, cooked': 'Wild rice, cooked',
});

keep('Rolls and buns', {
  'Roll, white, hard': 'Crusty roll (hard roll)',
  'Roll, white, hot dog bun': 'Hot dog bun',
  'Roll, white, hamburger bun': 'Hamburger bun',
  'Roll, white, hoagie, submarine': 'Sub roll (hoagie)',
  'Breadsticks, soft, fast food / restaurant': 'Breadsticks, soft (restaurant)',
  'Roll, whole wheat': 'Wholewheat roll',
  'Roll, multigrain': 'Multigrain roll',
});

keep('Salad dressings and vegetable oils', {
  'Coconut oil': 'Coconut oil',
  'Olive oil': 'Olive oil',
  'Canola oil': 'Canola oil',
  'Sunflower oil': 'Sunflower oil',
  'Sesame oil': 'Sesame oil',
  'Peanut oil': 'Peanut oil',
  'Flaxseed oil': 'Flaxseed oil',
  'Blue or roquefort cheese dressing': 'Blue cheese dressing',
  'Caesar dressing': 'Caesar dressing',
  'French or Catalina dressing': 'French dressing',
  'Honey mustard dressing': 'Honey mustard dressing',
  'Italian dressing, made with vinegar and oil': 'Italian dressing',
  'Sesame dressing': 'Sesame dressing',
  'Ranch dressing': 'Ranch dressing',
  'Thousand Island dressing': 'Thousand Island dressing',
  'Caesar dressing, light': 'Caesar dressing, light',
  'Italian dressing, light': 'Italian dressing, light',
  'Ranch dressing, light': 'Ranch dressing, light',
});

keep('Saltine crackers', { 'Crackers, saltine': 'Saltine crackers' });

keep('Sausages', {
  'Blood sausage': 'Blood sausage (black pudding)',
  Bratwurst: 'Bratwurst',
  'Polish sausage': 'Polish sausage (kielbasa)',
  'Italian sausage': 'Italian sausage',
  'Turkey or chicken sausage': 'Chicken or turkey sausage',
});

keep('Seafood mixed dishes', {
  'Fish with tomato-based sauce': 'Fish in tomato sauce',
  'Fish curry': 'Fish curry',
  Ceviche: 'Ceviche',
  'Stew, fish': 'Fish stew',
  'Crab, cake': 'Crab cakes',
  'Fish, cake or patty': 'Fish cakes',
  'Shrimp toast': 'Prawn toast',
  'Tuna noodle casserole with cream or white sauce': 'Tuna pasta bake (tuna noodle casserole)',
  'Tuna salad, made with mayonnaise': 'Tuna mayo (tuna salad)',
  'Tuna salad, made with light mayonnaise': 'Tuna mayo, light',
  'Seafood salad': 'Seafood salad',
  'Shrimp garden salad, shrimp, lettuce, eggs, tomato and/or carrots, other vegetables, no dressing': 'Prawn salad, no dressing',
  'Shrimp shish kabob with vegetables, excluding potatoes': 'Prawn kebab (skewer) with vegetables',
});

keep('Seafood sandwiches', {
  'Fish sandwich, fried (fast food)': 'Fish burger, fried (fast food)',
  'Fish sandwich, grilled': 'Fish burger, grilled',
  'Fish wrap sandwich': 'Fish wrap',
  'Sardine sandwich': 'Sardine sandwich',
  'Tuna salad sandwich on white': 'Tuna mayo sandwich',
  'Tuna salad sandwich wrap': 'Tuna mayo wrap',
});

keep('Shellfish', {
  Octopus: 'Octopus, cooked',
  'Clams, steamed or boiled': 'Clams, steamed',
  'Oysters, raw': 'Oysters, raw',
  'Scallops, steamed or boiled': 'Scallops, cooked',
  'Shrimp, fried': 'Prawns, fried, breaded',
  'Shrimp cocktail': 'Prawn cocktail',
  'Seafood sauce': 'Cocktail sauce (seafood sauce)',
  'Shrimp scampi': 'Prawns in garlic butter (scampi)',
});

keep('Smoothies and grain drinks', {
  'Fruit smoothie, with whole fruit and dairy, added protein': 'Protein smoothie (fruit and dairy)',
  'Fruit smoothie, with whole fruit, no dairy': 'Fruit smoothie, no dairy',
  'Fruit smoothie, bottled': 'Fruit smoothie, bottled',
  'Fruit and vegetable smoothie, no dairy': 'Green smoothie (fruit and vegetable)',
  'Horchata, made with water': 'Horchata',
});

keep('Soft drinks', {
  'Soft drink, cream soda': 'Cream soda',
  'Soft drink, ginger ale': 'Ginger ale',
  'Soft drink, root beer': 'Root beer',
});
