# USDA foods → src/food/more.ts

These scripts make the ~1,350 extra foods you can search for in the app (`src/food/more.ts`). The data comes
from USDA FoodData Central, which is public domain. The app's own everyday foods live in `src/food/common.ts`
and are written by hand. These scripts never touch them.

## Rebuilding

1. Download these three JSON files from https://fdc.nal.usda.gov/download-datasets and unzip them into one
   folder outside the repo:
   - Survey Foods (FNDDS 2021-2023): `FoodData_Central_survey_food_json_2024-10-31.zip` (unzips to `surveyDownload.json`)
   - SR Legacy: `FoodData_Central_sr_legacy_food_json_2018-04.zip`
   - Foundation Foods: `FoodData_Central_foundation_food_json_2025-12-18.zip`
2. Run the scripts from a work folder outside the repo. They write `all.json`, `keep.json`, `rows.json` and
   `review.txt` to the folder you run them from.

```sh
node <repo>/scripts/usda-foods/extract.mjs <folder with the USDA files>   # -> all.json
node <repo>/scripts/usda-foods/gen.mjs                                    # -> keep.json, review.txt
node <repo>/scripts/usda-foods/build.mjs <repo>/src/food/more.ts          # -> more.ts (and rows.json)
```

3. Run `npm test` in the repo. It checks every food's numbers, the search and "say what you ate".

## What each file does

- `gen.mjs` picks everyday foods out of FNDDS, cleans up their names and drops near-copies. Its hand-made
  decisions are in `rules.mjs` … `rules10.mjs`: names to change, foods to leave out, and repeats of the
  app's own foods. Read `review.txt` after a change.
- `picks.mjs` lists raw and dry ingredients from SR Legacy (raw chicken, dry rice…) for people who weigh food
  before cooking.
- `build.mjs` picks a sensible default portion ("1 fillet", "1 glass", "½ cup"…), checks that protein,
  carbs, fat and alcohol add up to the calories (foods that don't are left out), and writes `more.ts`.
- Helpers: `find.mjs` (look up SR Legacy/Foundation foods), `por.mjs` (see a food's USDA portions),
  `dedupe.mjs` and `cmp.mjs` (find foods that repeat one in `common.ts`).

## Rules

- **Never change a food's id.** Meal plans keep foods by id. Ids are `f` + FNDDS food code, or `s` + SR NDB
  number. A second food made from the same code gets a `b` on the end.
- Don't edit `more.ts` by hand. Change the rules here and build again.
- No vague foods (e.g. a generic "energy drink": scan the can instead).
