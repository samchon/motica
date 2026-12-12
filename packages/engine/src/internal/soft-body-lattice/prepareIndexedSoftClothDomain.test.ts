import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieSoftBodyBoundarySample,
} from "@automovie/interface";

import { prepareIndexedSoftClothDomain } from "./prepareIndexedSoftClothDomain";

/** One right triangle with unit legs, held still with no gravity. */
function triangle(indices: number[] = [0, 1, 2]): IAutoMovieIndexedSoftCloth {
  return {
    type: "indexed-cloth",
    version: 1,
    id: "triangle",
    units: "meter",
    solver: {
      fixedStepDuration: 0.01,
      gravity: { x: 0, y: 0, z: 0 },
      drag: 0,
      iterations: 4,
      referenceSpeed: 1,
      maxSteps: 100,
      stretchCompliance: 0,
    },
    rest: [0, 0, 0, 1, 0, 0, 0, 0, 1],
    mass: [1, 1, 1],
    indices,
    anchors: [],
    states: [],
    colliders: [],
    wind: null,
    selfCollision: false,
  };
}

const initial: IAutoMovieSoftBodyBoundarySample = {
  step: 0,
  anchors: [],
  capsules: [],
};

test("returns the admission failure of a malformed cloth", () => {
  assert.deepEqual(prepareIndexedSoftClothDomain(triangle([0, 1, 7])), {
    success: false,
    value: null,
    errors: [
      {
        kind: "range",
        path: "$input.indices",
        expected: 'soft body "triangle" has an invalid triangle at index 0',
        value: [0, 1, 7],
        severity: "error",
        domain: "constraint",
        reason: 'soft body "triangle" has an invalid triangle at index 0',
        fix: 'Use a value for $input.indices that meets the requirement (soft body "triangle" has an invalid triangle at index 0)',
      },
    ],
  });
});

test("binds an admitted cloth's integration from its rest pose", () => {
  const admitted: ReturnType<typeof prepareIndexedSoftClothDomain> =
    prepareIndexedSoftClothDomain(triangle());
  assert.equal(admitted.success, true);
  if (!admitted.success) return;
  const run: ReturnType<
    ReturnType<typeof admitted.value.prepareStepWithBoundaries>
  > = admitted.value.prepareStepWithBoundaries()(initial);
  run.advance({ ...initial, step: 1 });
  // Without gravity or wind the rest pose is an equilibrium.
  assert.equal(run.step, 1);
  assert.deepEqual(
    Array.from(run.read().positions),
    [0, 0, 0, 1, 0, 0, 0, 0, 1],
  );
});

test("builds the admitted topology once for every later integration", () => {
  // The work-count guard of #4730: the topology is read from `indices` at
  // admission, and preparing and stepping integrations reads it no more.
  let reads: number = 0;
  const cloth: IAutoMovieIndexedSoftCloth = triangle();
  const indices: number[] = cloth.indices;
  Object.defineProperty(cloth, "indices", {
    get: (): number[] => {
      ++reads;
      return indices;
    },
  });
  const admitted: ReturnType<typeof prepareIndexedSoftClothDomain> =
    prepareIndexedSoftClothDomain(cloth);
  if (!admitted.success) throw new Error("expected an admitted cloth");
  const admission: number = reads;
  assert.ok(admission > 0);
  for (let run: number = 0; run < 3; ++run) {
    const integration = admitted.value.prepareStepWithBoundaries()(initial);
    integration.advance({ ...initial, step: 1 });
  }
  assert.equal(reads, admission);
});

test("passes registered external capsules to the integration", () => {
  const admitted: ReturnType<typeof prepareIndexedSoftClothDomain> =
    prepareIndexedSoftClothDomain(triangle());
  if (!admitted.success) throw new Error("expected an admitted cloth");
  assert.throws(() => admitted.value.prepareStepWithBoundaries(null, ["shin"])(initial), {
    message:
      'soft body "triangle" moving boundary[0] is missing registered capsule "shin"',
  });
});
