// The body on the muscle map: every muscle has its pictures and shapes, and a tap finds the right one.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { BODY_H, BODY_W, SHAPES, type Shape, type Side } from '@/progress/bodyShapes';
import { muscleAt } from '@/progress/bodyTap';
import { MUSCLES, type Muscle } from '@/progress/muscles';

const PICS = join(__dirname, '..', 'assets', 'muscles');
const SIDES: Side[] = ['front', 'back'];
const shapes = (side: Side) => Object.entries(SHAPES[side]) as [Muscle, Shape][];
/** 12 dots on Kyle's phone, where each body is about 168 wide. */
const REACH = (12 * BODY_W) / 168;

/** Width and height of a webp picture with a see-through background (VP8X). */
function size(file: string) {
  const b = readFileSync(file);
  assert.equal(b.toString('latin1', 12, 16), 'VP8X', file);
  return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
}

/** A point well inside a shape: the deepest spot on a grid over it. */
function middle(side: Side, corners: Shape['area'][number]) {
  const xs = corners.map(c => c[0]);
  const ys = corners.map(c => c[1]);
  let best = { x: 0, y: 0, d: -1 };
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 2) {
    for (let y = Math.min(...ys); y <= Math.max(...ys); y += 2) {
      // Inside if a line to the right crosses the edge an odd number of times.
      let odd = false;
      let d = Infinity;
      corners.forEach(([x1, y1], i) => {
        const [x2, y2] = corners[(i + 1) % corners.length];
        if (y1 > y !== y2 > y && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)) odd = !odd;
        d = Math.min(d, Math.hypot(x - x1, y - y1));
      });
      if (odd && d > best.d) best = { x, y, d };
    }
  }
  assert.ok(best.d > 0, side);
  return best;
}

test('every muscle is on the body, front or back, with a picture that fits its place', () => {
  for (const m of MUSCLES) assert.ok(SIDES.some(s => SHAPES[s][m]), `${m} is nowhere on the body`);
  const wanted = SIDES.flatMap(s => [`${s}_rest.webp`, ...shapes(s).map(([m]) => `${s}_${m}.webp`)]).sort();
  assert.deepEqual(readdirSync(PICS).sort(), wanted, 'pictures and shapes must be the same list');
  for (const side of SIDES) {
    assert.deepEqual(size(join(PICS, `${side}_rest.webp`)), [BODY_W, BODY_H]);
    for (const [m, { box, area }] of shapes(side)) {
      const [x, y, w, h] = box;
      assert.deepEqual(size(join(PICS, `${side}_${m}.webp`)), [w, h], `${side} ${m}: the picture must be as big as its place`);
      assert.ok(x >= 0 && y >= 0 && x + w <= BODY_W && y + h <= BODY_H, `${side} ${m} sticks out of the body picture`);
      assert.ok(area.length > 0);
      for (const [px, py] of area.flat()) assert.ok(px >= x - 6 && px <= x + w + 6 && py >= y - 6 && py <= y + h + 6, `${side} ${m}: tap area outside its picture`);
    }
  }
});

test('the map uses exactly these pictures, each for its own muscle', () => {
  const code = readFileSync(join(__dirname, '..', 'src', 'components', 'progress', 'MuscleMap.tsx'), 'utf8');
  const used = [...code.matchAll(/(\w+): require\('\.\.\/\.\.\/\.\.\/assets\/muscles\/(front|back)_(\w+)\.webp'\)/g)];
  for (const [, key, side, file] of used) assert.equal(key, file, `${side} ${key} shows the picture of ${file}`);
  assert.equal(used.length, readdirSync(PICS).length);
  for (const [, , side, file] of used) assert.ok(existsSync(join(PICS, `${side}_${file}.webp`)));
});

test('a tap in the middle of a muscle picks that muscle, left and right', () => {
  for (const side of SIDES) {
    for (const [m, { area }] of shapes(side)) {
      for (const corners of area) {
        const p = middle(side, corners);
        assert.equal(muscleAt(side, p.x, p.y, REACH), m, `${side} ${m} at ${p.x},${p.y}`);
      }
    }
  }
});

test('known spots on the body', () => {
  const at = (side: Side, x: number, y: number) => muscleAt(side, x, y, REACH);
  assert.equal(at('front', 260, 330), 'chest');
  assert.equal(at('front', 320, 500), 'abs');
  assert.equal(at('front', 240, 800), 'quads');
  assert.equal(at('front', 400, 800), 'quads');
  assert.equal(at('back', 320, 300), 'traps');
  assert.equal(at('back', 320, 540), 'lowerBack');
  assert.equal(at('back', 260, 640), 'glutes');
  assert.equal(at('back', 400, 850), 'hamstrings');
  assert.equal(at('back', 230, 1080), 'calves');
});

test('just next to a muscle still counts; the head and the empty space around the body do not', () => {
  const [x, , , ] = SHAPES.front.forearms!.box;
  const wrist = SHAPES.front.forearms!.area.flat().reduce((a, b) => (b[0] < a[0] ? b : a)); // the most left corner
  assert.equal(muscleAt('front', wrist[0] - REACH / 2, wrist[1], REACH), 'forearms');
  assert.equal(muscleAt('front', wrist[0] - REACH / 2, wrist[1], REACH / 4), null);
  assert.ok(x > 0);
  for (const side of SIDES) {
    assert.equal(muscleAt(side, 0, 0, REACH), null);
    assert.equal(muscleAt(side, 320, 60, REACH), null, `${side}: the head is not a muscle on the map`);
    assert.equal(muscleAt(side, BODY_W, BODY_H, REACH), null);
  }
});
