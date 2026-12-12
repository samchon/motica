import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieIndexedSoftCloth } from "@automovie/interface";


import { AutoMovieEngineSoftBody } from "../../soft/AutoMovieEngineSoftBody";
import { prepareIndexedSoftCloth } from "./prepareIndexedSoftCloth";

/** Two 3-4-5 triangles stitched along the three-metre edge. */
const panel: IAutoMovieIndexedSoftCloth = {
  type: "indexed-cloth",
  version: 1,
  id: "panel",
  units: "meter",
  rest: [0, 0, 0, 3, 0, 0, 0, 4, 0, 0, -4, 0],
  mass: [1, 1, 1, 1],
  indices: [0, 1, 2, 1, 0, 3],
  solver: {
    fixedStepDuration: 1 / 60,
    gravity: { x: 0, y: 0, z: 0 },
    drag: 0,
    iterations: 1,
    referenceSpeed: 1,
    maxSteps: 1,
    stretchCompliance: 0,
    dihedralCompliance: 0,
  },
  anchors: [],
  states: [],
  colliders: [],
  wind: null,
  selfCollision: false,
};

void test("compiles one directed hinge from oppositely oriented faces", () => {
  const topology = prepareIndexedSoftCloth(panel);
  assert.deepEqual(topology.triangles, [[0, 1, 2], [1, 0, 3]]);
  assert.deepEqual(
    topology.edges.map(({ vertices, length }) => [vertices, length]),
    [[[0, 1], 3], [[1, 2], 5], [[0, 2], 4], [[0, 3], 4], [[1, 3], 5]],
  );
  assert.deepEqual(Array.from(topology.bends), [0, 1, 2, 3]);
  assert.equal(topology.shortest, 3);
});

void test("reports the endpoints of a same-direction seam", () => {
  assert.throws(
    () => prepareIndexedSoftCloth({ ...panel, indices: [0, 1, 2, 0, 1, 3] }),
    { name: "RangeError", message: 'soft body "panel" has an invalid shared edge 0\u20131' },
  );
});

void test("reports an unrepresentable rest edge in a finite-area face", () => {
  assert.throws(
    () => prepareIndexedSoftCloth({
      ...panel,
      rest: [0, 0, 0, 1e155, 0, 0, 0, 1e-155, 0],
      mass: [1, 1, 1],
      indices: [0, 1, 2],
    }),
    { name: "RangeError", message: 'soft body "panel" has a degenerate rest edge 0\u20131' },
  );
});

void test("reads each rest index once across admission and independent integrations", () => {
  let reads = 0;
  const indices = [...panel.indices];
  panel.indices.forEach((value, index) => Object.defineProperty(indices, index, {
    get(): number {
      ++reads;
      return value;
    },
  }));
  const domain: IAutoMovieIndexedSoftCloth = { ...panel, indices };
  const admitted = AutoMovieEngineSoftBody.prepareIndexedSoftClothDomain(domain);
  assert(admitted.success);
  assert.equal(reads, indices.length);

  const initial = { step: 0, anchors: [], capsules: [] };
  const next = { ...initial, step: 1 };
  const first = admitted.value.prepareStepWithBoundaries()(initial);
  const second = admitted.value.prepareStepWithBoundaries()(initial);
  const rest = second.read();
  first.advance(next, null, true);
  assert.equal(first.step, next.step);
  assert.deepEqual(second.read(), rest);
  first.rewind();
  assert.deepEqual(first.read(), rest);
  assert.equal(reads, indices.length);

  reads = 0;
  assert(AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain }).success);
  assert.equal(reads, indices.length);
  const independent = AutoMovieEngineSoftBody.prepareStepSoftBodyWithBoundaries(domain)(initial);
  assert.deepEqual(independent.read(), rest);
  assert.equal(reads, 2 * indices.length);
});

void test("keeps the first indexed rest finding in both admission paths", () => {
  const cases = [
    {
      domain: { ...panel, indices: [0, 1, 2, 0, 1, 3] },
      reason: 'soft body "panel" has an invalid shared edge 0\u20131',
    },
    {
      domain: { ...panel, rest: [0, 0, 0, 1e155, 0, 0, 0, 1e-155, 0], mass: [1, 1, 1], indices: [0, 1, 2] },
      reason: 'soft body "panel" has a degenerate rest edge 0\u20131',
    },
    {
      domain: { ...panel, rest: [...panel.rest, 0, 0, 1], mass: [...panel.mass, 1] },
      reason: 'soft body "panel" has an unused cloth particle',
    },
  ];
  for (const { domain, reason } of cases) {
    const only = AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain });
    const prepared = AutoMovieEngineSoftBody.prepareIndexedSoftClothDomain(domain);
    assert.deepEqual(prepared, only);
    assert(!only.success);
    assert.deepEqual(only.errors[0], {
      kind: "range", severity: "error", path: "$input.indices", expected: reason,
      value: domain.indices,
      domain: "constraint", reason,
      fix: `Use a value for $input.indices that meets the requirement (${reason})`,
    });
  }

  // The shared rest edge is three metres and one fixed step lasts 1/60 s.
  for (const [speed, success] of [[180, true], [180.000001, false]] as const) {
    const domain = { ...panel, solver: { ...panel.solver, referenceSpeed: speed } };
    const only = AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain });
    const prepared = AutoMovieEngineSoftBody.prepareIndexedSoftClothDomain(domain);
    assert.equal(only.success, success);
    assert.equal(prepared.success, success);
    if (!only.success) {
      assert.deepEqual(prepared, only);
      assert.equal(only.errors[0]!.path, "$input.solver.fixedStepSeconds");
    }
  }
});
