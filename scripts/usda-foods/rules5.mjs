// Fifth batch: Pasta dishes .. Pineapple.
import { keep } from './rules2.mjs';

keep('Pasta mixed dishes, excludes macaroni and cheese', {
  'Gnocchi, potato': 'Gnocchi',
  'Lasagna with meat (restaurant)': 'Lasagne (restaurant)',
  'Lasagna with chicken or turkey': 'Lasagne, chicken',
  'Lasagna, meatless, with vegetables': 'Lasagne, vegetable',
  'Ravioli, meat-filled, no sauce': 'Ravioli, meat (no sauce)',
  'Ravioli, meat-filled, with tomato sauce or meat sauce': 'Ravioli, meat, in tomato sauce',
  'Ravioli, cheese-filled, no sauce': 'Ravioli, cheese (no sauce)',
  'Ravioli, cheese-filled, with tomato sauce': 'Ravioli, cheese, in tomato sauce',
  'Ravioli, cheese and spinach-filled, no sauce': 'Ravioli, spinach and ricotta (no sauce)',
  'Manicotti, cheese-filled, with tomato sauce, meatless': 'Cannelloni, cheese, in tomato sauce',
  'Tortellini, cheese-filled, no sauce': 'Tortellini, cheese (no sauce)',
  'Tortellini, meat-filled, no sauce': 'Tortellini, meat (no sauce)',
  'Tortellini, cheese-filled, with cream sauce': 'Tortellini, cheese, in cream sauce',
  'Tortellini, cheese-filled, meatless, with tomato sauce': 'Tortellini, cheese, in tomato sauce',
  'Pasta with tomato-based sauce, cheese and meat': 'Pasta bake with mince and cheese',
  'Pasta with tomato-based sauce and cheese': 'Pasta with tomato sauce and cheese',
  'Pasta with tomato-based sauce, homemade': 'Pasta with tomato sauce',
  'Pasta with tomato-based sauce, restaurant': 'Pasta with tomato sauce (restaurant)',
  'Pasta with tomato-based sauce, and added vegetables, homemade': 'Pasta with tomato sauce and vegetables',
  'Pasta with tomato-based sauce and meat, restaurant': 'Pasta with meat sauce (restaurant)',
  'Pasta with tomato-based sauce and poultry, homemade': 'Pasta with chicken in tomato sauce',
  'Pasta with tomato-based sauce and seafood, homemade': 'Pasta with seafood in tomato sauce',
  'Pasta with cream sauce, homemade': 'Pasta with cream sauce (alfredo)',
  'Pasta with cream sauce, restaurant': 'Pasta with cream sauce (restaurant)',
  'Pasta with cream sauce and added vegetables, from home recipe': 'Pasta primavera (cream sauce and vegetables)',
  'Pasta with cream sauce and meat, homemade': 'Pasta with bacon or ham in cream sauce (carbonara-style)',
  'Pasta with cream sauce and poultry, homemade': 'Pasta with chicken in cream sauce',
  'Pasta with cream sauce and seafood, homemade': 'Pasta with seafood in cream sauce',
  'Pasta, whole grain, with tomato-based sauce, homemade': 'Wholewheat pasta with tomato sauce',
  'Macaroni or pasta salad, made with mayonnaise': 'Pasta salad, creamy (mayonnaise)',
  'Macaroni or pasta salad, made with Italian dressing': 'Pasta salad with Italian dressing',
  'Macaroni or pasta salad with tuna': 'Tuna pasta salad',
  'Macaroni or pasta salad with chicken': 'Chicken pasta salad',
});

keep('Pasta sauces, tomato-based', {
  'Spaghetti sauce': 'Pasta sauce, tomato (marinara)',
  'Spaghetti sauce with meat': 'Bolognese sauce (meat sauce)',
  'Vodka sauce with tomatoes and cream': 'Vodka sauce (tomato and cream)',
});

keep('Pasta, noodles, cooked grains', {
  'Long rice noodles, made from mung beans, cooked': 'Glass noodles, cooked',
  'Pasta, whole grain, cooked': 'Wholewheat pasta, cooked',
  Barley: 'Barley, cooked',
  'Buckwheat groats': 'Buckwheat, cooked',
  Millet: 'Millet, cooked',
  Bulgur: 'Bulgur wheat, cooked',
});

keep('Peaches and nectarines', {
  Nectarine: 'Nectarine',
  'Peach, in syrup, canned': 'Peaches, canned in syrup',
  'Peach, juice pack, canned': 'Peaches, canned in juice',
});

keep('Peanut butter and jelly sandwiches', {
  'Peanut butter sandwich, with regular peanut butter, on white bread': 'Peanut butter sandwich',
  'Nutella sandwich on white bread': 'Chocolate spread sandwich',
  'Jelly sandwich, on white bread': 'Jam sandwich',
});

keep('Pears', {
  'Pear, Asian': 'Asian pear (nashi)',
  'Pear, in syrup, canned': 'Pears, canned in syrup',
  'Pear, juice pack, canned': 'Pears, canned in juice',
});

keep('Pineapple', {
  'Pineapple, in syrup, canned': 'Pineapple, canned in syrup',
  'Pineapple, juice pack, canned': 'Pineapple, canned in juice',
});
