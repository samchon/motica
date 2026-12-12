import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieFluidDomain } from "@automovie/interface";

import { prepareFluidDomainReplay } from "./prepareFluidDomainReplay";
import { simulateFluidDomain } from "./simulateFluidDomain";

/** A sloped 3 x 2 basin with a timed tap, a drain and an open east edge. */
const basin: IAutoMovieFluidDomain = {
  version: 1,
  id: "basin",
  units: "meter",
  grid: { columns: 3, rows: 2, cellX: 1, cellZ: 1, origin: { x: 0, y: 0, z: 0 } },
  solver: {
    fixedStepDuration: 0.05,
    gravity: 10,
    drag: 0.5,
    dryDepth: 0.001,
    referenceDepth: 1,
    maxSteps: 12,
  },
  boundaries: { xMin: "wall", xMax: "open", zMin: "wall", zMax: "wall" },
  bed: [0.2, 0.1, 0, 0.3, 0.1, 0],
  depth: [0.8, 0.2, 0, 0.5, 0, 0.1],
  solid: [false, false, false, false, false, false],
  sources: [{ id: "tap", column: 0, row: 1, flowRate: 0.4, start: 0.1, end: 0.3 }],
  drains: [{ id: "plug", column: 1, row: 0, flowRate: 0.2, start: 0, end: null, sillLevel: 0.15 }],
  sprays: [],
};

test("reads steps in any order as replays from zero would", () => {
  const read = prepareFluidDomainReplay(basin);
  for (const step of [0, 3, 4, 12, 2, 2, 7, 0, 12])
    assert.deepStrictEqual(read(step), simulateFluidDomain(basin, step));
});

test("keeps its state across a refused read", () => {
  const read = prepareFluidDomainReplay(basin);
  read(5);
  assert.throws(() => read(13), {
    message: 'fluid domain "basin" cannot be seeked to step 13: the declared budget stops at 12',
  });
  assert.deepStrictEqual(read(6), simulateFluidDomain(basin, 6));
});
