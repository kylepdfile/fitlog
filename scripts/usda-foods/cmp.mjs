// Close pairs (new food vs app food) with both values, to spot true repeats.
// Usage: node cmp.mjs <path to src/food/common.ts>
import fs from 'node:fs';
const src = fs.readFileSync(process.argv[2], 'utf8');
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/yogurt/g, 'yoghurt');
const core = s => fold(s).split(/[,(]/)[0].trim();
const cur = [];
for (const m of src.matchAll(/^\s*\['([^']+)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)', ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), '[a-z]*', '([^']*)'/gm))
  cur.push({ id: m[1], name: m[2], portion: m[3], g: +m[4], kcal: +m[5], p: +m[6], c: +m[7], f: +m[8], words: m[9].split('|') });
const rows = JSON.parse(fs.readFileSync('rows.json', 'utf8'));
for (const r of rows) {
  const n = fold(r[1]), c = core(r[1]);
  for (const k of cur) {
    const words = k.words.map(fold);
    if (!(n === fold(k.name) || words.includes(n) || c === core(k.name) || words.includes(c) || c === fold(k.name))) continue;
    const close = Math.abs(r[4] - k.kcal) <= Math.max(8, k.kcal * 0.1) && Math.abs(r[5] - k.p) <= 2 && Math.abs(r[7] - k.f) <= 2.5;
    console.log(`${close ? 'SAME?' : '     '} ${r[1]} [${r[4]} p${r[5]} c${r[6]} f${r[7]}]  vs  ${k.id} "${k.name}" [${k.kcal} p${k.p} c${k.c} f${k.f}]`);
  }
}
