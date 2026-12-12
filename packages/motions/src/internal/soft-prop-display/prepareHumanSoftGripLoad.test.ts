import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareHumanSoftGripLoad } from "./prepareHumanSoftGripLoad";

const DOMAIN: IAutoMovieIndexedSoftCloth = {
  type: "indexed-cloth",
  version: 1,
  units: "meter",
  id: "bag",
  rest: [0, 0, 0, 1, 0, 0, 0, 1, 0],
  indices: [0, 1, 2],
  mass: [1, 1, 1],
  solver: {
    fixedStepDuration: 0.5,
    gravity: { x: 0, y: -9.81, z: 0 },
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

describe("prepareHumanSoftGripLoad", async () => {
  const bag: IAutoMovieMotionHumanProp = {
    subject: "bag",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    soft: DOMAIN,
  };
  const { state } = await standingPerformanceState([bag]);
  state.props[0]!.soft = { success: true, value: {
    dt: 0.5,
    steps: [new Float64Array(9), new Float64Array(9), new Float64Array(9)],
    hands: [
      { person: "actor", side: "left" },
      { person: "actor", side: "right" },
    ],
    loads: [
      [{ x: 1, y: -10, z: 0 }, { x: 0, y: -5, z: 0 }],
      [{ x: 2, y: -20, z: 0 }, { x: 0, y: -15, z: 0 }],
      [{ x: 3, y: -30, z: 0 }, { x: 0, y: -25, z: 0 }],
    ],
  } };

  test("holds each solver step's world force across its dt interval and clamps outside bounds", () => {
    const prepared = prepareHumanSoftGripLoad(state, "bag", "actor", "right");
    assert.ok(prepared.success);
    const right = prepared.value;
    assert.deepEqual(right(-1), { x: 0, y: -5, z: 0 });
    assert.deepEqual(right(0.49), { x: 0, y: -5, z: 0 });
    assert.deepEqual(right(0.5), { x: 0, y: -15, z: 0 });
    assert.deepEqual(right(0.99), { x: 0, y: -15, z: 0 });
    assert.deepEqual(right(5.0), { x: 0, y: -25, z: 0 });
  });

  test("returns zero force for a hand that never bears the soft prop", () => {
    const prepared = prepareHumanSoftGripLoad(state, "bag", "stranger", "left");
    assert.ok(prepared.success);
    const other = prepared.value;
    assert.deepEqual(other(0.5), { x: 0, y: 0, z: 0 });
  });
});
