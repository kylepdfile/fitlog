// Pulls the few things MultiStride needs out of the USDA FoodData Central JSON files.
import fs from 'node:fs';
const dir = process.argv[2];
const files = { sr: 'FoodData_Central_sr_legacy_food_json_2018-04.json', fndds: 'surveyDownload.json', fdn: 'FoodData_Central_foundation_food_json_2025-12-18.json' };
const out = [];
for (const [src, file] of Object.entries(files)) {
  const j = JSON.parse(fs.readFileSync(`${dir}/${file}`, 'utf8'));
  const list = j.SRLegacyFoods ?? j.SurveyFoods ?? j.FoundationFoods;
  for (const f of list) {
    const n = {};
    for (const fn of f.foodNutrients ?? []) {
      const num = fn.nutrient?.number;
      if (fn.amount === undefined) continue;
      n[num] = fn.amount;
    }
    const kcal = n['208'] ?? n['958'] ?? n['957'];
    out.push({
      src, id: f.fdcId, code: f.foodCode ?? f.ndbNumber ?? null, name: f.description,
      cat: f.wweiaFoodCategory?.wweiaFoodCategoryDescription ?? f.foodCategory?.description ?? '',
      kcal, p: n['203'], c: n['205'], f: n['204'], fib: n['291'], alc: n['221'],
      portions: (f.foodPortions ?? []).map(p => ({ d: p.portionDescription && p.portionDescription !== 'Quantity not specified' ? p.portionDescription : [p.amount, p.measureUnit?.name !== 'undetermined' ? p.measureUnit?.name : '', p.modifier].filter(Boolean).join(' '), raw: p.portionDescription, g: p.gramWeight })),
    });
  }
  console.log(src, list.length);
}
fs.writeFileSync('all.json', JSON.stringify(out));
