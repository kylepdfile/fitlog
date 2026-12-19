// Prints the USDA portions of kept foods whose name matches the regex.
// Usage: node por.mjs "<regex>"
import fs from 'node:fs';
const keep = JSON.parse(fs.readFileSync('keep.json', 'utf8'));
const re = new RegExp(process.argv[2], 'i');
for (const f of keep) {
  if (!re.test(f.name)) continue;
  const ps = f.portions.map(p => `${p.raw}=${Math.round(p.g)}`).join(' | ');
  console.log(`${f.name} [${f.cat}] ${f.kcal}kcal :: ${ps}`);
}
