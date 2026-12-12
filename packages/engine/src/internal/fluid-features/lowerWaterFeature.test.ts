import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieFluidDomain,
  IAutoMovieWaterFeature,
  IAutoMovieWaterFeatureFrame,
} from "@automovie/interface";

import { lowerWaterFeature } from "./lowerWaterFeature";
import { prepareLowerWaterFeature } from "./prepareLowerWaterFeature";

/** A walled two-cell dam at dt = 0.1, g = 10 with one upward jet. */
const dam: IAutoMovieFluidDomain = {
  version: 1,
  id: "dam",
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
  bed: [0, 0],
  depth: [1, 0],
  solid: [false, false],
  sources: [],
  drains: [],
  sprays: [
    {
      id: "jet",
      column: 0,
      row: 0,
      rate: 10,
      lifetime: 1,
      speed: 1,
      direction: { x: 0, y: 1, z: 0 },
      spread: 0,
      size: 0.02,
      seed: 7,
      maxParticles: 4,
      lodDistance: 1,
    },
  ],
};

function feature(mode: IAutoMovieWaterFeature["mode"], domain: string = "dam"): IAutoMovieWaterFeature {
  return {
    id: "pool",
    environment: "house",
    space: "court",
    domain,
    kind: "pond",
    mode,
    boundaries: [],
    material: null,
  };
}

test("solves a flowing feature at the step of its shot second", () => {
  // One step moves the 0.1 m³ upwind flux across the dam.
  const frame: IAutoMovieWaterFeatureFrame = lowerWaterFeature({
    feature: feature("flowing"),
    domain: dam,
    time: 0.1,
  });
  assert.equal(frame.feature, "pool");
  assert.equal(frame.state.step, 1);
  assert.deepEqual(frame.state.depth, [1 - 0.1, 0.1]);
  assert.equal(frame.surface.step, 1);
  assert.equal(frame.spray.step, 1);
  assert.deepEqual(frame.spray.particles.map((particle) => particle.index), [0, 1]);
});

test("reads step zero for a static feature at any second", () => {
  const frame = lowerWaterFeature({ feature: feature("static"), domain: dam, time: 0.5 });
  assert.equal(frame.state.step, 0);
  assert.deepEqual(frame.state.depth, [1, 0]);
  assert.deepEqual(frame.spray.particles.map((particle) => particle.index), [0]);
});

test("strides the spray by the camera distance", () => {
  // At t = 0.3 indices 0..3 live; stride 1 + floor(2 / 1) = 3 keeps 3 and 0.
  const frame = lowerWaterFeature({
    feature: feature("simulated"),
    domain: dam,
    time: 0.3,
    cameraDistance: 2,
  });
  assert.deepEqual(frame.spray.particles.map((particle) => particle.index), [0, 3]);
});

test("reads a prepared feature at seconds in any order as single lowerings", () => {
  for (const mode of ["static", "flowing", "simulated"] as const) {
    const read = prepareLowerWaterFeature({ feature: feature(mode), domain: dam });
    const seconds: [time: number, cameraDistance: number][] = [[0.3, 2], [0.1, 0], [0.5, 1], [0.5, 1], [0, 3]];
    for (const [time, cameraDistance] of seconds)
      assert.deepStrictEqual(
        read(time, cameraDistance),
        lowerWaterFeature({ feature: feature(mode), domain: dam, time, cameraDistance }),
      );
  }
});

test("shares one step's state and surface without exposing mutable replay data", () => {
  const read = prepareLowerWaterFeature({ feature: feature("flowing"), domain: dam });
  const first: IAutoMovieWaterFeatureFrame = read(0.1);
  assert.throws(() => { first.state.depth[0] = 0; }, TypeError);
  assert.throws(() => { first.surface.mesh.positions[0] = 50; }, TypeError);
  const second: IAutoMovieWaterFeatureFrame = read(0.15, 2);
  assert.equal(second.state, first.state);
  assert.equal(second.surface, first.surface);
  assert.deepEqual(second.state.depth, [0.9, 0.1]);
  assert.equal(second.surface.mesh.positions[0], 0);
  assert.notEqual(read(0.2).state, first.state);
});

test("refuses a feature bound to another domain", () => {
  assert.throws(() => lowerWaterFeature({ feature: feature("static", "lake"), domain: dam, time: 0 }), {
    message: 'water feature "pool" binds fluid domain "lake", not "dam"',
  });
});
