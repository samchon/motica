import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareHumanSoftRim } from "./prepareHumanSoftRim";

const DOMAIN: IAutoMovieIndexedSoftCloth = {
  type: "indexed-cloth",
  version: 1,
  units: "meter",
  id: "sleeve",
  rest: [0, 0, 0, 1, 0, 0, 0, 1, 0],
  indices: [0, 1, 2],
  mass: [1, 1, 1],
  solver: {
    fixedStepDuration: 0.5,
    gravity: { x: 0, y: 0, z: 0 },
    drag: 0,
    iterations: 2,
    stretchCompliance: 0.01,
    referenceSpeed: 1,
    maxSteps: 4,
  },
  anchors: [],
  states: [],
  colliders: [],
  wind: null,
  selfCollision: false,
  contact: null,
};

describe("prepareHumanSoftRim", async () => {
  const sleeve: IAutoMovieMotionHumanProp = {
    subject: "sleeve",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    soft: DOMAIN,
  };
  const { state } = await standingPerformanceState([sleeve]);
  state.props[0]!.soft = { success: true, value: {
    dt: 0.5,
    steps: [
      new Float64Array([0, 0, 0, 2, 4, 6, 10, 20, 30]),
      new Float64Array([0, 0, 0, 6, 8, 10, 14, 24, 34]),
    ],
    hands: [],
    loads: [],
    rims: new Map([["cuff", [2, 1]]]),
  } };

  test("interpolates the rim's vertices in the rim's declared particle order", () => {
    const prepared = prepareHumanSoftRim(state, "sleeve", "cuff");
    assert.ok(prepared.success);
    const points = prepared.value(0.25); // share = 0.5
    assert.equal(points.length, 2);
    // Particle 2 midpoint: (12, 22, 32); particle 1 midpoint: (4, 6, 8).
    assert.ok(Math.hypot(points[0]!.x - 12, points[0]!.y - 22, points[0]!.z - 32) < 1e-12);
    assert.ok(Math.hypot(points[1]!.x - 4, points[1]!.y - 6, points[1]!.z - 8) < 1e-12);
  });

  test("refuses an unknown rim name and lists the available rims as feasible alternatives", () => {
    const prepared = prepareHumanSoftRim(state, "sleeve", "collar");
    assert.ok(!prepared.success);
    assert.equal(prepared.value, null);
    const error = prepared.errors[0];
    assert.equal(error?.kind, "affordance");
    assert.equal(error?.axis, "rim");
    assert.equal(error?.value, "collar");
    assert.deepEqual(error?.feasible, { kind: "alternatives", values: ["cuff"] });
  });
});
