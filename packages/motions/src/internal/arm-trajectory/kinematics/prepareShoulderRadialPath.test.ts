import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareShoulderRadialPath } from "./prepareShoulderRadialPath";

/** The radial sweep maintains reach as an arm rises from beside the body. */
test("sweeps the wrist forward at its authored shoulder distance", () => {
  const ahead = { x: 0, y: 0, z: 1 };
  const reach = prepareShoulderRadialPath({ x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 0.5 }, ahead);
  const halfway = reach(0.5);
  const projection = 0.75 / Math.SQRT2;
  assert.ok(Math.abs(halfway.y + projection) < 1e-12);
  assert.ok(Math.abs(halfway.z - projection) < 1e-12);
  const overhead = prepareShoulderRadialPath({ x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }, ahead)(0.5);
  assert.ok(Math.abs(overhead.y) < 1e-12 && Math.abs(overhead.z - 1) < 1e-12);
});
