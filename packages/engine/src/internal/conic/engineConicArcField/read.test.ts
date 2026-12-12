import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieConicArc, IAutoMovieConicFieldJet } from "@automovie/interface";

import { read } from "./read";

const E: number = Math.SQRT2 - 1;
const jet = (value: number, ds: number = 0): IAutoMovieConicFieldJet.IJet => [value, ds, 0, 0, 0, 0];
function ray(native: number | null, reverse: boolean): IAutoMovieConicArc.IRay {
  return { point: [0, 0], tangent: [0, 1], radial: [1, 0, 0], logCurvature: 0, native, clock: null, position: "interior", reverse };
}

test("refuses a missing clock, a nonpositive extent and a closed shoulder", (): void => {
  for (const [extents, shoulder, native] of [
    [[jet(3), jet(2)], jet(E), null],
    [[jet(0), jet(2)], jet(E), 0.3],
    [[jet(3), jet(-1)], jet(E), 0.3],
    [[jet(3), jet(2)], jet(0), 0.3],
    [[jet(3), jet(2)], jet(1), 0.3],
  ] as const)
    assert.equal(read(extents, shoulder, ray(native, false)).success, false);
  const refused = read([jet(0), jet(2)], jet(1), ray(null, false));
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.deepEqual(refused.errors.map(({ path }) => path), [
    "$input.ray.native",
    "$input.extents[0]",
    "$input.shoulder",
  ]);
});

test("differentiates the point by the first extent as x / a and leaves y unchanged", (): void => {
  // x = a·(s^2 + 2wts)/D is linear in a; y does not read a.
  const t: number = 0.3;
  const s: number = 1 - t;
  const w: number = Math.SQRT1_2;
  const D: number = s * s + 2 * w * t * s + t * t;
  const x: number = (3 * (s * s + 2 * w * t * s)) / D;
  const y: number = (2 * (2 * w * t * s + t * t)) / D;
  const value = read([jet(3, 1), jet(2)], jet(E), ray(t, false));
  if (!value.success) return assert.fail(value.errors[0]?.reason);
  const { point } = value.value;
  assert.ok(Math.abs(point[0][0] - x) < 1e-15 && Math.abs(point[1][0] - y) < 1e-15);
  assert.ok(Math.abs(point[0][1] - x / 3) < 1e-15);
  assert.equal(point[1][1], 0);
  assert.ok(Math.abs(point[0][3]) < 1e-15);
});

test("reads a reversed ray from the swapped extents and reflects it back", (): void => {
  const t: number = 0.3;
  const s: number = 1 - t;
  const w: number = Math.SQRT1_2;
  const D: number = s * s + 2 * w * t * s + t * t;
  // Reversed, the second extent 2 is the first chart axis; the reflection swaps the coordinates back.
  const value = read([jet(3, 1), jet(2)], jet(E), ray(t, true));
  if (!value.success) return assert.fail(value.errors[0]?.reason);
  const { point } = value.value;
  const first: number = (3 * (2 * w * t * s + t * t)) / D;
  assert.ok(Math.abs(point[0][0] - first) < 1e-15);
  assert.ok(Math.abs(point[0][1] - first / 3) < 1e-15);
  assert.ok(Math.abs(point[1][0] - (2 * (s * s + 2 * w * t * s)) / D) < 1e-15);
});
