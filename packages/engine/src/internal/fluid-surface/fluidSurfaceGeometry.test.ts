import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidState,
  IAutoMovieFluidSurface,
} from "@automovie/interface";

import { fluidSurfaceGeometry } from "./fluidSurfaceGeometry";

/** A flat 2 x 2 pond of 2 m cells from origin (0, 1, 0) over a level bed. */
const pond: IAutoMovieFluidDomain = {
  version: 1,
  id: "pond",
  units: "meter",
  grid: { columns: 2, rows: 2, cellX: 2, cellZ: 2, origin: { x: 0, y: 1, z: 0 } },
  solver: {
    fixedStepDuration: 0.1,
    gravity: 10,
    drag: 0,
    dryDepth: 0.01,
    referenceDepth: 1,
    maxSteps: 10,
  },
  boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
  bed: [0, 0, 0, 0],
  depth: [0.5, 0.5, 0.5, 0.5],
  solid: [false, false, false, false],
  sources: [],
  drains: [],
  sprays: [],
};

function still(depth: number[], domain: string = "pond"): IAutoMovieFluidState {
  return {
    domain,
    step: 4,
    time: 0.4,
    depth,
    velocityX: [0, 2, 0, 0, 0, 0],
    velocityZ: [0, 0, 0, 0, 0, 0],
    volume: 0,
    sourceVolume: 0,
    drainVolume: 0,
    outflowVolume: 0,
  };
}

test("draws a continuous flat surface across the cell corners and averages their flow", (): void => {
  const surface: IAutoMovieFluidSurface = fluidSurfaceGeometry({
    domain: pond,
    state: still([0.5, 0.5, 0.5, 0.5]),
  });
  assert.equal(surface.domain, "pond");
  assert.equal(surface.step, 4);
  assert.deepEqual(surface.mesh.positions, [
    0, 1.5, 0, 2, 1.5, 0, 4, 1.5, 0,
    0, 1.5, 2, 2, 1.5, 2, 4, 1.5, 2,
    0, 1.5, 4, 2, 1.5, 4, 4, 1.5, 4,
  ]);
  assert.deepEqual(surface.mesh.normals, [
    0, 1, 0, 0, 1, 0, 0, 1, 0,
    0, 1, 0, 0, 1, 0, 0, 1, 0,
    0, 1, 0, 0, 1, 0, 0, 1, 0,
  ]);
  assert.deepEqual(surface.mesh.uvs, [
    0, 0, 0.5, 0, 1, 0, 0, 0.5, 0.5, 0.5, 1, 0.5, 0, 1, 0.5, 1, 1, 1,
  ]);
  assert.deepEqual(surface.mesh.indices, [
    0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5,
    3, 6, 4, 4, 6, 7, 4, 7, 5, 5, 7, 8,
  ]);
  assert.deepEqual(surface.bounds, { min: { x: 0, y: 1.5, z: 0 }, max: { x: 4, y: 1.5, z: 4 } });
  // The two cells beside face 2 each carry velocity 1, the opposite row is still.
  assert.deepEqual(surface.flow, [1, 0, 1, 0, 1, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0, 0, 0, 0, 0]);
});

test("omits the dry cell at the threshold without lowering the neighboring surface", (): void => {
  const surface: IAutoMovieFluidSurface = fluidSurfaceGeometry({
    domain: pond,
    state: still([0.5, 0.01, 0.5, 0.5]),
  });
  assert.deepEqual(surface.mesh.indices, [
    0, 3, 1, 1, 3, 4, 3, 6, 4, 4, 6, 7, 4, 7, 5, 5, 7, 8,
  ]);
  assert.deepEqual(surface.bounds, { min: { x: 0, y: 1.5, z: 0 }, max: { x: 4, y: 1.5, z: 4 } });
});

test("refuses a state of another domain", () => {
  assert.throws(
    () => fluidSurfaceGeometry({ domain: pond, state: still([0.5, 0.5, 0.5, 0.5], "lake") }),
    { message: 'fluid domain "pond" cannot draw a surface from a state of "lake"' },
  );
});

/**
 * @evidence contracts/development/common.md#meaningful-documentation Covers both singleton orientations and a square control.
 * @evidence contracts/development/testing.md#behavioral-verification Reads an admitted domain and fixed solved state through the free-surface owner.
 * @evidence contracts/development/testing.md#independent-expectations The domain origin and cell widths determine its bounds and each wet cell contributes two upward triangles.
 */
test("covers every wet cell to its outer edges, including singleton axes", (): void => {
  for (const [columns, rows] of [[1, 1], [2, 1], [1, 3], [3, 3]] as const) {
    const cells: number = columns * rows;
    const depth: number[] = new Array<number>(cells).fill(0.5);
    const surface: IAutoMovieFluidSurface = fluidSurfaceGeometry({
      domain: {
        ...pond,
        grid: { ...pond.grid, columns, rows },
        bed: new Array<number>(cells).fill(0),
        depth,
        solid: new Array<boolean>(cells).fill(false),
      },
      state: {
        ...still(depth),
        velocityX: new Array<number>((columns + 1) * rows).fill(0),
        velocityZ: new Array<number>(columns * (rows + 1)).fill(0),
      },
    });
    assert.equal(surface.mesh.indices!.length, 6 * cells);
    assert.deepEqual(surface.bounds, {
      min: { x: 0, y: 1.5, z: 0 },
      max: { x: 2 * columns, y: 1.5, z: 2 * rows },
    });
  }
});
