// Checks the "How to do it" guides on every build: every built-in exercise has a full guide, its moving
// figure and still picture are in the app, and nothing is left over. Run: npm test
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { GUIDES } from '@/guides/data';
import { BUILT_IN_EXERCISES } from '@/store/library';

const ASSETS = join(__dirname, '..', 'assets', 'guides');

test('every built-in exercise has a complete guide with the same name', () => {
  for (const ex of BUILT_IN_EXERCISES) {
    const g = GUIDES[ex.id];
    assert.ok(g, `no guide for ${ex.id}`);
    assert.equal(g.name, ex.name, ex.id);
    assert.ok(g.main.length > 0, `${ex.id}: main muscles`);
    assert.ok(g.steps.length >= 2, `${ex.id}: steps`);
    assert.ok(g.tips.length > 0 && g.avoid.length > 0, `${ex.id}: tips / avoid`);
    for (const s of [g.easier, g.easierWhy, g.harder, g.harderWhy]) assert.ok(s.trim(), `${ex.id}: easier / harder`);
  }
  assert.equal(Object.keys(GUIDES).length, BUILT_IN_EXERCISES.length, 'a guide for an exercise that is not in the app');
});

test('every guide has its moving figure and still picture, listed in media.ts', () => {
  const media = readFileSync(join(__dirname, '..', 'src', 'guides', 'media.ts'), 'utf8');
  for (const id of Object.keys(GUIDES)) {
    for (const f of [`${id}.webp`, `${id}-still.webp`]) {
      const p = join(ASSETS, f);
      assert.ok(existsSync(p), `missing ${f}`);
      assert.equal(readFileSync(p).subarray(8, 12).toString('latin1'), 'WEBP', `${f} is not a WebP picture`);
      assert.ok(media.includes(`assets/guides/${f}'`), `${f} not listed in media.ts`);
    }
  }
  assert.equal(readdirSync(ASSETS).length, Object.keys(GUIDES).length * 2, 'extra files in assets/guides');
});
