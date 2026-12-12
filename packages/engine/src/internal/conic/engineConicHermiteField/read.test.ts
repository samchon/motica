import assert from "node:assert/strict";
import { test } from "vitest";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieConicArc, IAutoMovieConicFieldJet } from "@automovie/interface";

import { AD } from "../engineConicFieldJet/AD";
import { NUMBER } from "../engineConicFieldJet/NUMBER";
import { prepare } from "../engineConicHermite/prepare";
import { projective } from "./projective";
import { read } from "./read";

const jet = (value: number): IAutoMovieConicFieldJet.IJet => [value, 0, 0, 0, 0, 0];
function ray(position: "first" | "interior", clock: number | null): IAutoMovieConicArc.IRay {
  return { point: [0, 0], tangent: [0, 1], radial: [1, 0, 0], logCurvature: 0, native: null, clock, position, reverse: false };
}

test("refuses an interior reading without its clock", (): void => {
  const made = prepare(AD, jet(2), jet(3), jet(0.5), jet(0.05));
  if (!made.success || made.value === null) return assert.fail("no end");
  assert.equal(read(made.value, ray("interior", null)).success, false);
});

test("reads the same primal point as the numeric projective reading", (): void => {
  const made = prepare(AD, jet(2), jet(3), jet(0.5), jet(0.05));
  const numeric = prepare(NUMBER, 2, 3, 0.5, 0.05);
  if (!made.success || made.value === null || !numeric.success || numeric.value === null) return assert.fail("no end");
  const reading = requireGeometryValue(read(made.value, ray("interior", 0.7)));
  const expected = projective(NUMBER, numeric.value, numeric.value.weights.map(Math.log), 0.7);
  assert.ok(Math.abs(reading.point[0][0] - expected.point[0]) < 1e-15);
  assert.ok(Math.abs(reading.point[1][0] - expected.point[1]) < 1e-15);
  // Constant source jets carry no station derivative.
  assert.equal(reading.point[1][1], 0);
});
