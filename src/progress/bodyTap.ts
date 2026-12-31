// Which muscle is under your finger on the muscle map. Some muscles are small on a phone,
// so a tap just next to a muscle counts for it too.
import { SHAPES, type Shape, type Side } from './bodyShapes';
import type { Muscle } from './muscles';

type Corners = Shape['area'][number];

/** Is the point inside the shape? (Counts how many edges lie to its right: an odd number means inside.) */
function inside(x: number, y: number, corners: Corners) {
  let odd = false;
  corners.forEach(([x1, y1], i) => {
    const [x2, y2] = corners[(i + 1) % corners.length];
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)) odd = !odd;
  });
  return odd;
}

/** How far the point is from the nearest edge of the shape. */
function distance(x: number, y: number, corners: Corners) {
  let near = Infinity;
  corners.forEach(([x1, y1], i) => {
    const [x2, y2] = corners[(i + 1) % corners.length];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const along = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    near = Math.min(near, Math.hypot(x - x1 - along * dx, y - y1 - along * dy));
  });
  return near;
}

/** The muscle at a spot in the picture, or else the nearest one within `reach`, or else none. All in picture dots. */
export function muscleAt(side: Side, x: number, y: number, reach: number): Muscle | null {
  let best: Muscle | null = null;
  let near = reach;
  for (const [muscle, shape] of Object.entries(SHAPES[side]) as [Muscle, Shape][]) {
    for (const corners of shape.area) {
      if (inside(x, y, corners)) return muscle;
      const d = distance(x, y, corners);
      if (d <= near) {
        near = d;
        best = muscle;
      }
    }
  }
  return best;
}
