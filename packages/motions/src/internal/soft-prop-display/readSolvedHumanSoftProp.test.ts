import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { readSolvedHumanSoftProp } from "./readSolvedHumanSoftProp";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

const SOFT_DOMAIN: IAutoMovieIndexedSoftCloth = {
  type: "indexed-cloth",
  version: 1,
  units: "meter",
  id: "cloth",
  rest: [0, 0, 0, 1, 0, 0, 0, 1, 0],
  indices: [0, 1, 2],
  mass: [1, 1, 1],
  solver: {
    fixedStepDuration: 0.25,
    gravity: { x: 0, y: -9.81, z: 0 },
    drag: 0,
    iterations: 2,
    stretchCompliance: 0.01,
    referenceSpeed: 1,
    maxSteps: 10,
  },
  anchors: [],
  states: [],
  colliders: [],
  wind: null,
  selfCollision: false,
  contact: null,
};

function prop(subject: string, soft?: IAutoMovieIndexedSoftCloth): IAutoMovieMotionHumanProp {
  return {
    subject,
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    ...(soft === undefined ? {} : { soft }),
  };
}

describe("readSolvedHumanSoftProp", async () => {
  const { state } = await standingPerformanceState([
    prop("rigid"),
    prop("unprepared", SOFT_DOMAIN),
    prop("ready", SOFT_DOMAIN),
    prop("failed", SOFT_DOMAIN),
  ]);
  const unpreparedState = state.props.find(({ prop: p }) => p.subject === "unprepared")!;
  unpreparedState.soft = undefined;
  const readyState = state.props.find(({ prop: p }) => p.subject === "ready")!;
  const solved = {
    dt: 0.5,
    steps: [new Float64Array([0, 0, 0])],
    hands: [],
    loads: [],
  };
  readyState.soft = { success: true, value: solved };
  const failure = refuseHumanMotion({
    kind: "parameter",
    axis: "failed.soft.solver.maxSteps",
    value: 1001,
    reason: "the solve exceeded its step budget",
    fix: "increase the authored solver step budget",
  });
  state.props.find(({ prop: p }) => p.subject === "failed")!.soft = failure;

  test("returns the prepared soft trajectory record when present", () => {
    const result = readSolvedHumanSoftProp(state, "ready");
    assert.ok(result.success);
    assert.equal(result.value, solved);
  });

  test("returns the solver's original finding when there is no trajectory", () => {
    assert.equal(readSolvedHumanSoftProp(state, "failed"), failure);
  });

  test("refuses a rigid or missing prop with a parameter refusal", () => {
    for (const subject of ["rigid", "missing"]) {
      const result = readSolvedHumanSoftProp(state, subject);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.value, subject);
    }
  });

  test("throws when a declared soft prop has not been prepared yet", () => {
    assert.throws(
      () => readSolvedHumanSoftProp(state, "unprepared"),
      /Soft prop unprepared has not been prepared/,
    );
  });
});
