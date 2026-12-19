// Looks up raw ingredients in SR Legacy and Foundation Foods, e.g. to add one to picks.mjs.
// Usage: node find.mjs "<regex>" ["<regex>" ...]   (N=100 node find.mjs ... to see more)
import fs from 'node:fs';
const all =JSON.parse(fs.readFileSync('all.json', 'utf8')).filter(f => f.src === 'sr' || f.src === 'fdn');
for (const pat of process.argv.slice(2)) {
  const re = new RegExp(pat, 'i');
  const hits = all.filter(f => re.test(f.name));
  console.log(`## ${pat} (${hits.length})`);
  for (const f of hits.slice(0, +(process.env.N || 40))) console.log(`${f.src}${f.code ?? f.id} | ${f.name} | ${Math.round(f.kcal)} | p${f.p} c${f.c} f${f.f}`);
}
