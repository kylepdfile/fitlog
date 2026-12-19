// Finds new foods that repeat one of the app's own foods (src/food/common.ts).
// Usage: node dedupe.mjs <path to common.ts>
import fs from 'node:fs';

const src = fs.readFileSync(process.argv[2], 'utf8');
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/yogurt/g, 'yoghurt');
const core = s => fold(s).split(/[,(]/)[0].trim();
const curated = [];
for (const m of src.matchAll(/^\s*\['([^']+)', '((?:[^'\\]|\\.)*)', '(?:[^'\\]|\\.)*', [\d.]+, [\d.]+, [\d.]+, [\d.]+, [\d.]+, '[a-z]*', '([^']*)'/gm)) {
  curated.push({ id: m[1], name: m[2].replace(/\\'/g, "'"), words: m[3].split('|').filter(Boolean) });
}
console.log('curated foods', curated.length);
const rows = JSON.parse(fs.readFileSync('rows.json', 'utf8'));
const out = { same: [], word: [], close: [] };
for (const r of rows) {
  const n = fold(r[1]), c = core(r[1]);
  for (const k of curated) {
    const kn = fold(k.name), kc = core(k.name), words = k.words.map(fold);
    if (n === kn) out.same.push(`${r[1]}  =  ${k.id} "${k.name}"`);
    else if (words.includes(n)) out.word.push(`${r[1]}  =  word of ${k.id} "${k.name}"`);
    else if (c === kc || words.includes(c) || c === kn) out.close.push(`${r[1]}  ~  ${k.id} "${k.name}"`);
  }
}
for (const [k, v] of Object.entries(out)) console.log(`\n## ${k} (${v.length})\n` + v.join('\n'));
