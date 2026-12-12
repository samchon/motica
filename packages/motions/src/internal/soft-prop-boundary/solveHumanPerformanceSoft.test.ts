import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { solveHumanPerformanceSoft } from "./solveHumanPerformanceSoft";

const CLOTH: IAutoMovieIndexedSoftCloth = {
  type: "indexed-cloth",
  version: 1,
  units: "meter",
  id: "patch",
  rest: [0, 1, 0, 1, 1, 0, 0, 0, 0],
  indices: [0, 1, 2],
  mass: [1, 1, 1],
  solver: {
    fixedStepDuration: 0.5,
    gravity: { x: 0, y: -9.81, z: 0 },
    drag: 0,
    iterations: 2,
    stretchCompliance: 0.01,
    referenceSpeed: 1,
    maxSteps: 10,
  },
  anchors: [
    { id: "a0", particle: 0, position: { x: 0, y: 1, z: 0 } },
    { id: "a1", particle: 1, position: { x: 1, y: 1, z: 0 } },
  ],
  states: [],
  colliders: [],
  wind: null,
  selfCollision: false,
  contact: null,
};

describe("solveHumanPerformanceSoft", async () => {
  const rigid: IAutoMovieMotionHumanProp = {
    subject: "box",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
  };
  const cloth: IAutoMovieMotionHumanProp = {
    subject: "patch",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    soft: CLOTH,
  };
  const { state } = await standingPerformanceState([rigid, cloth]);

  test("refuses a prop without a soft domain", () => {
    const boxState = state.props.find(({ prop }) => prop.subject === "box")!;
    const refused = solveHumanPerformanceSoft(state, boxState);
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.value, "box");
  });

  test("integrates the soft cloth across the full performance duration while keeping anchored particles fixed", () => {
    const patchState = state.props.find(({ prop }) => prop.subject === "patch")!;
    const result = solveHumanPerformanceSoft(state, patchState);
    assert.ok(result.success);
    const solved = result.value;
    // Performance is 2 s at dt = 0.5 s => 4 steps + initial rest = 5 snapshots.
    assert.equal(solved.dt, 0.5);
    assert.equal(solved.steps.length, 5);
    for (const snap of solved.steps) {
      // Anchored particles 0 and 1 stay at (0,1,0) and (1,1,0).
      assert.ok(Math.hypot(snap[0]!, snap[1]! - 1, snap[2]!) < 1e-12);
      assert.ok(Math.hypot(snap[3]! - 1, snap[4]! - 1, snap[5]!) < 1e-12);
    }
    // Free particle 2 starts at y = 0 and falls under gravity by the final step.
    assert.ok(solved.steps[4]![7]! < 0);
  });
});
