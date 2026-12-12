import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieSoftBodyDomain,
} from "@automovie/interface";

import { inspectSoftBodyDomain } from "./inspectSoftBodyDomain";

/** Two particles one metre apart, still, with no anchors or colliders. */
function pair(): IAutoMovieSoftBodyDomain {
  return {
    version: 1,
    id: "pair",
    units: "meter",
    lattice: { columns: 2, rows: 1 },
    solver: {
      fixedStepDuration: 0.01,
      gravity: { x: 0, y: -9.8, z: 0 },
      drag: 0,
      iterations: 4,
      stiffness: { structural: 1, shear: 1, bend: 1 },
      referenceSpeed: 1,
      maxSteps: 100,
    },
    rest: [0, 0, 0, 1, 0, 0],
    mass: [1, 1],
    anchors: [],
    states: [],
    colliders: [],
    wind: null,
    selfCollision: false,
  };
}

/** One triangle of three particles, its stretch compliance zero. */
function triangle(): IAutoMovieIndexedSoftCloth {
  return {
    type: "indexed-cloth",
    version: 1,
    id: "triangle",
    units: "meter",
    solver: {
      fixedStepDuration: 0.5,
      gravity: { x: 0, y: -9.8, z: 0 },
      drag: 0,
      iterations: 4,
      referenceSpeed: 1,
      maxSteps: 100,
      stretchCompliance: 0,
    },
    rest: [0, 0, 0, 1, 0, 0, 0, 0, 1],
    mass: [1, 1, 1],
    indices: [0, 1, 2],
    anchors: [],
    states: [],
    colliders: [],
    wind: null,
    selfCollision: false,
  };
}

function never(): number {
  throw new Error("a lattice is not read as an indexed cloth");
}

test("admits a well-formed lattice", () => {
  assert.deepEqual(inspectSoftBodyDomain({ domain: pair() }, never), {
    success: true,
    value: null,
  });
});

test("names a wrong schema version and wrong units", () => {
  assert.deepEqual(
    inspectSoftBodyDomain(
      {
        domain: {
          ...pair(),
          version: 2 as IAutoMovieSoftBodyDomain["version"],
          units: "inch" as IAutoMovieSoftBodyDomain["units"],
        },
      },
      never,
    ),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "type",
          path: "$input.version",
          expected: "soft body schema version must be 1, but was 2",
          reason: "soft body schema version must be 1, but was 2",
          fix: "Use a value for $input.version that meets the requirement (soft body schema version must be 1, but was 2)",
          value: 2,
          severity: "error",
        },
        {
          domain: "constraint",
          kind: "type",
          path: "$input.units",
          expected: 'soft body units must be "meter", but was inch',
          reason: 'soft body units must be "meter", but was inch',
          fix: "Use a value for $input.units that meets the requirement (soft body units must be \"meter\", but was inch)",
          value: "inch",
          severity: "error",
        },
      ],
    },
  );
});

test("refuses a lattice of one particle", () => {
  assert.deepEqual(
    inspectSoftBodyDomain(
      {
        domain: {
          ...pair(),
          lattice: { columns: 1, rows: 1 },
          rest: [0, 0, 0],
          mass: [1],
        },
      },
      never,
    ),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "range",
          path: "$input.lattice",
          expected:
            "a soft body lattice must hold at least two particles, or it carries no constraint at all",
          reason: "a soft body lattice must hold at least two particles, or it carries no constraint at all",
          fix: "Use a value for $input.lattice that meets the requirement (a soft body lattice must hold at least two particles, or it carries no constraint at all)",
          value: 1,
          severity: "error",
        },
      ],
    },
  );
});

test("refuses a step that travels past the shortest lattice edge", () => {
  // dt * referenceSpeed / shortest = 0.5 * 4 / 1 = 2, one over the bound.
  const domain: IAutoMovieSoftBodyDomain = pair();
  domain.solver.fixedStepDuration = 0.5;
  domain.solver.referenceSpeed = 4;
  assert.deepEqual(inspectSoftBodyDomain({ domain }, never), {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "range",
        path: "$input.solver.fixedStepSeconds",
        expected:
          "a position-based step may not travel further than the shortest constraint: dt·referenceSpeed/shortestRestLength <= 1, but the travel number is 2",
        reason: "a position-based step may not travel further than the shortest constraint: dt·referenceSpeed/shortestRestLength <= 1, but the travel number is 2",
        fix: "Use a value for $input.solver.fixedStepSeconds that meets the requirement (a position-based step may not travel further than the shortest constraint: dt·referenceSpeed/shortestRestLength <= 1, but the travel number is 2)",
        value: 0.5,
        overshoot: 1,
        severity: "error",
      },
    ],
  });
});

test("reads an indexed cloth's shortest edge through the given reader", () => {
  const read: IAutoMovieIndexedSoftCloth[] = [];
  assert.deepEqual(
    inspectSoftBodyDomain({ domain: triangle() }, (cloth) => {
      read.push(cloth);
      return 1;
    }),
    { success: true, value: null },
  );
  assert.equal(read.length, 1);
  // A shortest edge of 1 / 4 m makes the 0.5 s step travel 2 edges.
  assert.deepEqual(
    inspectSoftBodyDomain({ domain: triangle() }, () => 0.25),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "range",
          path: "$input.solver.fixedStepSeconds",
          expected:
            "a position-based step may not travel further than the shortest constraint: dt·referenceSpeed/shortestRestLength <= 1, but the travel number is 2",
          reason: "a position-based step may not travel further than the shortest constraint: dt·referenceSpeed/shortestRestLength <= 1, but the travel number is 2",
          fix: "Use a value for $input.solver.fixedStepSeconds that meets the requirement (a position-based step may not travel further than the shortest constraint: dt·referenceSpeed/shortestRestLength <= 1, but the travel number is 2)",
          value: 0.5,
          overshoot: 1,
          severity: "error",
        },
      ],
    },
  );
});

test("turns a reader's RangeError into an index violation and rethrows others", () => {
  assert.deepEqual(
    inspectSoftBodyDomain({ domain: triangle() }, () => {
      throw new RangeError("index 7 names no particle");
    }),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "range",
          path: "$input.indices",
          expected: "index 7 names no particle",
          reason: "index 7 names no particle",
          fix: "Use a value for $input.indices that meets the requirement (index 7 names no particle)",
          value: [0, 1, 2],
          severity: "error",
        },
      ],
    },
  );
  assert.throws(
    () =>
      inspectSoftBodyDomain({ domain: triangle() }, () => {
        throw new TypeError("not a cloth");
      }),
    { name: "TypeError", message: "not a cloth" },
  );
});

test("names duplicate, inverted, degenerate and embedding colliders", () => {
  assert.deepEqual(
    inspectSoftBodyDomain(
      {
        domain: {
          ...pair(),
          colliders: [
            {
              kind: "sphere",
              id: "ball",
              center: { x: 0, y: 0, z: 0 },
              radius: 0.5,
            },
            {
              kind: "box",
              id: "ball",
              min: { x: 5, y: 5, z: 5 },
              max: { x: 5, y: 6, z: 6 },
            },
            {
              kind: "body-capsule",
              id: "forearm",
              actor: "hero",
              capsule: { from: "leftLowerArm", to: "leftLowerArm", radius: 0.04 },
            },
          ],
        },
      },
      never,
    ),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "type",
          path: "$input.colliders[1].id",
          expected: 'collider id "ball" is duplicated',
          reason: 'collider id "ball" is duplicated',
          fix: "Use a value for $input.colliders[1].id that meets the requirement (collider id \"ball\" is duplicated)",
          value: "ball",
          severity: "error",
        },
        {
          domain: "constraint",
          kind: "range",
          path: "$input.colliders[1].max.x",
          expected: "collider box max x must be strictly above its min (5)",
          reason: "collider box max x must be strictly above its min (5)",
          fix: "Use a value for $input.colliders[1].max.x that meets the requirement (collider box max x must be strictly above its min (5))",
          value: 5,
          severity: "error",
        },
        {
          domain: "constraint",
          kind: "range",
          path: "$input.colliders[2].capsule.to",
          expected: "body-capsule endpoints must name two distinct bones",
          reason: "body-capsule endpoints must name two distinct bones",
          fix: "Use a value for $input.colliders[2].capsule.to that meets the requirement (body-capsule endpoints must name two distinct bones)",
          value: "leftLowerArm",
          severity: "error",
        },
        {
          domain: "constraint",
          kind: "type",
          path: "$input.colliders[0]",
          expected: 'rest particle 0 starts inside collider "ball"',
          reason: 'rest particle 0 starts inside collider "ball"',
          fix: "Use a value for $input.colliders[0] that meets the requirement (rest particle 0 starts inside collider \"ball\")",
          value: 0,
          severity: "error",
        },
      ],
    },
  );
});

test("refuses a zero wind direction", () => {
  assert.deepEqual(
    inspectSoftBodyDomain(
      {
        domain: {
          ...pair(),
          wind: {
            direction: { x: 0, y: 0, z: 0 },
            acceleration: 1,
            gustAcceleration: 0,
            gustHz: 0,
          },
        },
      },
      never,
    ),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "type",
          path: "$input.wind.direction",
          expected: "wind direction must be a non-zero vector",
          reason: "wind direction must be a non-zero vector",
          fix: "Use a value for $input.wind.direction that meets the requirement (wind direction must be a non-zero vector)",
          value: { x: 0, y: 0, z: 0 },
          severity: "error",
        },
      ],
    },
  );
});
