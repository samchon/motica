import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidState,
  IAutoMovieFluidSurface,
} from "@automovie/interface";

import { prepareFluidSurfaceGeometry } from "./prepareFluidSurfaceGeometry";

/** A 2 x 1 pond of unit cells over a bed stepping from 0 to 1. */
const pond: IAutoMovieFluidDomain = {
  version: 1,
  id: "pond",
  units: "meter",
  grid: { columns: 2, rows: 1, cellX: 1, cellZ: 1, origin: { x: 0, y: 0, z: 0 } },
  solver: {
    fixedStepDuration: 0.1,
    gravity: 10,
    drag: 0,
    dryDepth: 0,
    referenceDepth: 1,
    maxSteps: 10,
  },
  boundaries: { xMin: "wall", xMax: "wall", zMin: "wall", zMax: "wall" },
  bed: [0, 1],
  depth: [1, 1],
  solid: [false, false],
  sources: [],
  drains: [],
  sprays: [],
};

function at(step: number, depth: number[], domain: string = "pond"): IAutoMovieFluidState {
  return {
    domain,
    step,
    time: step / 10,
    depth,
    velocityX: [0, 0, 0],
    velocityZ: [0, 0, 0, 0],
    volume: 0,
    sourceVolume: 0,
    drainVolume: 0,
    outflowVolume: 0,
  };
}

test("reads each state against the bound lattice, in any order", () => {
  const read = prepareFluidSurfaceGeometry(pond);
  const later: IAutoMovieFluidSurface = read(at(5, [1, 2]));
  const earlier: IAutoMovieFluidSurface = read(at(1, [1, 1]));
  assert.equal(later.step, 5);
  assert.deepEqual(later.mesh.positions, [0, 1, 0, 1, 2, 0, 2, 3, 0, 0, 1, 1, 1, 2, 1, 2, 3, 1]);
  assert.equal(earlier.step, 1);
  assert.deepEqual(earlier.mesh.positions, [0, 1, 0, 1, 1.5, 0, 2, 2, 0, 0, 1, 1, 1, 1.5, 1, 2, 2, 1]);
});

test("triangulates the singleton row and slopes the normal along x only", (): void => {
  // The boundary corners use the adjacent cell's elevation. The free
  // surface rises 1 over the 2 m domain, so the normal is (-1, 2, 0) / sqrt(5).
  const surface: IAutoMovieFluidSurface = prepareFluidSurfaceGeometry(pond)(at(0, [1, 1]));
  assert.deepEqual(surface.mesh.indices, [0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5]);
  assert.deepEqual(surface.bounds, { min: { x: 0, y: 1, z: 0 }, max: { x: 2, y: 2, z: 1 } });
  assert.ok(surface.mesh.normals !== null);
  const expectedNormal: [number, number, number] = [-1 / Math.sqrt(5), 2 / Math.sqrt(5), 0];
  surface.mesh.normals.forEach((value: number, index: number): void => {
    assert.ok(Math.abs(value - expectedNormal[index % 3]!) <= 1e-15, `normal[${index}] ${value}`);
  });
  assert.deepEqual(surface.mesh.uvs, [0, 0, 0.5, 0, 1, 0, 0, 1, 0.5, 1, 1, 1]);
});

test("refuses a state of another domain on read", () => {
  const read = prepareFluidSurfaceGeometry(pond);
  assert.throws(() => read(at(0, [1, 1], "lake")), {
    message: 'fluid domain "pond" cannot draw a surface from a state of "lake"',
  });
});
