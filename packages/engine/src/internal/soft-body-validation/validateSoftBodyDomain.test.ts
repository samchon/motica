import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieIndexedSoftCloth } from "@automovie/interface";

import { validateSoftBodyDomain } from "./validateSoftBodyDomain";

/** One right triangle with legs of `leg` metres, stepped at 0.5 s. */
function triangle(leg: number, indices: number[] = [0, 1, 2]): IAutoMovieIndexedSoftCloth {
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
    rest: [0, 0, 0, leg, 0, 0, 0, 0, leg],
    mass: [1, 1, 1],
    indices,
    anchors: [],
    states: [],
    colliders: [],
    wind: null,
    selfCollision: false,
  };
}

test("admits an indexed cloth whose shortest edge bounds the step", () => {
  // Legs of 1 m: the shortest edge is 1, so the travel is 0.5 * 1 / 1.
  assert.deepEqual(validateSoftBodyDomain({ domain: triangle(1) }), {
    success: true,
    value: null,
  });
});

test("measures the travel from the cloth's own shortest rest edge", () => {
  // Legs of 1 / 4 m: the travel is 0.5 * 1 / 0.25 = 2.
  assert.deepEqual(validateSoftBodyDomain({ domain: triangle(0.25) }), {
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

test("reports a triangle naming a missing particle at its indices", () => {
  assert.deepEqual(
    validateSoftBodyDomain({ domain: triangle(1, [0, 1, 7]) }),
    {
      success: false,
      value: null,
      errors: [
        {
          domain: "constraint",
          kind: "range",
          path: "$input.indices",
          expected: 'soft body "triangle" has an invalid triangle at index 0',
          reason: 'soft body "triangle" has an invalid triangle at index 0',
          fix: "Use a value for $input.indices that meets the requirement (soft body \"triangle\" has an invalid triangle at index 0)",
          value: [0, 1, 7],
          severity: "error",
        },
      ],
    },
  );
});
