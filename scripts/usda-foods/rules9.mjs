// Ninth batch: Turnovers .. Yogurt (the last FNDDS groups).
import { keep } from './rules2.mjs';

keep('Turnovers and other grain-based items', {
  'Bread stuffing': 'Stuffing (bread stuffing)',
  'Empanada, beef': 'Empanada, beef',
  'Empanada, chicken': 'Empanada, chicken',
  Pierogi: 'Pierogi',
  'Pastry, meat / poultry-filled': 'Sausage roll (meat-filled pastry)',
  Spanakopita: 'Spanakopita (spinach and feta pastry)',
  Samosa: 'Samosa',
  'Quiche with meat, poultry or fish': 'Quiche Lorraine (bacon or ham)',
  'Spinach quiche, meatless': 'Spinach quiche',
  Vada: 'Vada (lentil fritter)',
  Tabbouleh: 'Tabbouleh',
  'Stuffed jalapeno pepper': 'Jalapeño poppers',
});

keep('Vegetable dishes', {
  'Sambar, vegetable stew': 'Sambar',
  'Stuffed pepper, with rice and meat': 'Stuffed peppers (mince and rice)',
  'Palak Paneer': 'Palak paneer (spinach and paneer curry)',
  'Channa Saag': 'Chana saag (chickpea and spinach curry)',
  'Greek Salad, no dressing': 'Greek salad, no dressing',
  'Cobb salad, no dressing': 'Cobb salad, no dressing',
  Ratatouille: 'Ratatouille',
  'Eggplant parmesan casserole, regular': 'Eggplant parmigiana (brinjal bake)',
  'Mushrooms, stuffed': 'Stuffed mushrooms',
  'Stew, vegetable': 'Vegetable stew',
  'Vegetable curry': 'Vegetable curry',
  'Vegetable curry with rice': 'Vegetable curry with rice',
});

keep('Vegetable juice', {
  'Beet juice': 'Beetroot juice',
  'Carrot juice': 'Carrot juice',
  'Tomato juice': 'Tomato juice',
  'Tomato and vegetable juice': 'Tomato and vegetable juice',
  'Celery juice': 'Celery juice',
});

keep('Vegetable sandwiches/burgers', {
  'Veggie burger, on bun': 'Veggie burger (in a bun)',
  'Falafel sandwich': 'Falafel pita',
  Bruschetta: 'Bruschetta',
  'Vegetable sandwich on white': 'Salad sandwich',
  'Vegetable sandwich on white, with cheese': 'Cheese and salad sandwich',
  'Vegetable sandwich wrap': 'Vegetable wrap',
  'Tomato sandwich on white': 'Tomato sandwich',
});

keep('White potatoes, baked or boiled', {
  'Potato, baked, peel eaten': 'Baked potato (jacket potato)',
  'Potato, baked, peel eaten, with butter': 'Baked potato with butter',
  'Potato, baked, peel eaten, with sour cream': 'Baked potato with sour cream',
  'Potato, baked, peel eaten, with cheese': 'Baked potato with cheese',
  'Potato, boiled, peel not eaten, with butter or oil': 'Boiled potatoes with butter',
});

keep('Wine', {
  Mimosa: 'Mimosa',
  'Wine, sparkling': 'Sparkling wine (champagne)',
  'Wine, red': 'Red wine',
  'Wine, white': 'White wine',
  'Wine, rose': 'Rosé wine',
  'Wine, rice': 'Rice wine (sake)',
  'Wine, dessert, sweet': 'Sweet wine (dessert wine, port)',
  'Sangria, red': 'Sangria',
  'Wine spritzer': 'Wine spritzer',
});

keep('Yeast breads', {
  'Focaccia, Italian, plain': 'Focaccia',
  'Bread, Italian, Grecian, Armenian': 'Ciabatta or Italian bread',
  'Bread, egg, Challah': 'Challah (egg bread)',
  'Garlic bread (fast food)': 'Garlic bread',
  'Garlic bread, with melted cheese (fast food)': 'Cheesy garlic bread',
  'Bread, raisin': 'Raisin bread',
  'Bread, puri': 'Puri (fried bread)',
  'Bread, paratha': 'Paratha',
  'Bread, pita, whole wheat': 'Wholewheat pita',
  'Bread, pumpernickel': 'Pumpernickel',
  'Bread, multigrain': 'Multigrain bread (seeded)',
  'Injera, Ethiopian bread': 'Injera',
});

keep('Yogurt, Greek', {
  'Yogurt, Greek, low fat milk, plain': 'Greek yoghurt, low fat (plain)',
  'Yogurt, Greek, nonfat milk, plain': 'Greek yoghurt, fat free (plain)',
  'Yogurt, Greek, low fat milk, fruit': 'Greek yoghurt, fruit',
  'Yogurt, Greek, low fat milk, flavors other than fruit': 'Greek yoghurt, vanilla or flavoured',
});

keep('Yogurt, regular', {
  'Yogurt, whole milk, plain': 'Yoghurt, plain, full fat',
  'Yogurt, low fat milk, plain': 'Yoghurt, plain, low fat',
  'Yogurt, nonfat milk, plain': 'Yoghurt, plain, fat free',
  'Yogurt, whole milk, fruit': 'Yoghurt, fruit, full fat',
  'Yogurt, low fat milk, fruit': 'Yoghurt, fruit, low fat',
  'Yogurt, nonfat milk, fruit': 'Yoghurt, fruit, fat free (with sweetener)',
  'Yogurt, low fat milk, flavors other than fruit': 'Yoghurt, vanilla or flavoured',
  'Yogurt, liquid': 'Drinking yoghurt',
  'Yogurt parfait, with fruit': 'Yoghurt parfait with fruit',
});
