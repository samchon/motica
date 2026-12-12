
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IWalkPath } from "./IWalkPath";
import { prepareWalkPath } from "./prepareWalkPath";

// An L: 3 m along +Z, then 4 m along +X.
const PATH: IWalkPath = prepareWalkPath([
  { x: 0, y: 5, z: 0 },
  { x: 0, y: 5, z: 3 },
  { x: 4, y: 5, z: 3 },
]);

test("measures horizontal arc length and reads its points on the floor, clamped to the ends", () => {
  assert.equal(PATH.length, 7);
  assert.deepEqual(PATH.knots, [0, 3, 7]);
  assert.deepEqual(PATH.at(1.5), { x: 0, y: 0, z: 1.5 });
  assert.deepEqual(PATH.at(5), { x: 2, y: 0, z: 3 });
  assert.deepEqual(PATH.at(-1), { x: 0, y: 0, z: 0 });
  assert.deepEqual(PATH.at(9), { x: 4, y: 0, z: 3 });
});

test("reads a shared point from the earlier segment", () => {
  assert.deepEqual(PATH.at(3), { x: 0, y: 0, z: 3 });
});

test("finds the arc length of the nearest point, the first on a tie", () => {
  assert.equal(PATH.nearest({ x: -1, y: 0, z: 2 }), 2);
  assert.equal(PATH.nearest({ x: 2.5, y: 9, z: 4 }), 5.5);
  // (1, 2) lies a metre from both legs: the first wins.
  assert.equal(PATH.nearest({ x: 1, y: 0, z: 2 }), 2);
});

test("reads the heading of the chord across a neighbourhood, shifted inside the ends", () => {
  const heading: (s: number) => number = PATH.prepareHeading(0.5);
  assert.equal(heading(1), 0);
  assert.equal(heading(5), 90);
  // Across the corner the chord runs from (0, 2.5) to (0.5, 3).
  assert.ok(Math.abs(heading(3) - 45) <= 1e-12);
  // At the start the neighbourhood shifts to [0, 1].
  assert.equal(heading(0), 0);
});
