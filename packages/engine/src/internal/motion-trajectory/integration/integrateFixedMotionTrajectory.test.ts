import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstraintError, IAutoMovieIntegrateMotionTrajectory } from "@automovie/interface";

import { integrateFixedMotionTrajectory } from "./integrateFixedMotionTrajectory";

describe("integrateFixedMotionTrajectory", () => {
  test("integrates a cubic in time exactly on its fixed grid", () => {
    // x' = 3t², x(0) = 0: Simpson's rule, which classical Runge-Kutta reduces
    // to for a time-only rate, is exact for cubics, so x = t³ at each knot.
    const f: IAutoMovieIntegrateMotionTrajectory.IProps["f"] = (t) => ({
      dx: [3 * t * t],
    });
    const result = integrateFixedMotionTrajectory(
      { x0: [0], start: 0, end: 1, h: 0.25 },
      f,
      0.25,
    );
    assert.equal(result.success, true);
    const trajectory = result.value;
    assert.deepEqual(trajectory.times, [0, 0.25, 0.5, 0.75, 1]);
    for (const t of trajectory.times)
      assert.ok(Math.abs(trajectory.at(t).x[0]! - t ** 3) <= 1e-15);
  });

  test("ends on the requested second with a short last step", () => {
    const f: IAutoMovieIntegrateMotionTrajectory.IProps["f"] = () => ({ dx: [1] });
    const result = integrateFixedMotionTrajectory(
      { x0: [2], start: 0, end: 0.6, h: 0.25 },
      f,
      0.25,
    );
    assert.equal(result.success, true);
    const trajectory = result.value;
    assert.deepEqual(trajectory.times, [0, 0.25, 0.5, 0.6]);
    assert.equal(trajectory.end, 0.6);
    assert.ok(Math.abs(trajectory.at(0.6).x[0]! - 2.6) <= 1e-15);
  });

  test("stops at a rising event's root on the knots' dense output", () => {
    // x' = 1 from 0 crosses x = 0.3 at t = 0.3, inside the second step.
    const f: IAutoMovieIntegrateMotionTrajectory.IProps["f"] = () => ({ dx: [1] });
    const result = integrateFixedMotionTrajectory(
      {
        x0: [0],
        start: 0,
        end: 1,
        h: 0.25,
        events: [{ g: (_t, x) => x[0]! - 0.3, direction: "rising" }],
      },
      f,
      0.25,
    );
    assert.equal(result.success, true);
    const trajectory = result.value;
    assert.equal(trajectory.stopped, 0);
    assert.ok(Math.abs(trajectory.end - 0.3) <= 1e-12);
    assert.equal(trajectory.times.length, 3);
  });

  test("slices a block of the stacked state as the whole state holds it", () => {
    const f: IAutoMovieIntegrateMotionTrajectory.IProps["f"] = (t, x) => ({
      dx: [x[1]!, -x[0]!, Math.cos(t), -x[2]!],
    });
    const result = integrateFixedMotionTrajectory(
      { x0: [1, 0, 0, 1], start: 0, end: 2, h: 0.1 },
      f,
      0.1,
    );
    assert.equal(result.success, true);
    const trajectory = result.value;
    const block = trajectory.slice(2, 2);
    for (const t of [0.05, 0.731, 1.99])
      assert.deepEqual(block(t), trajectory.at(t).x.slice(2, 4));
  });

  test("retains precisely the completed knots when a rate refuses a later step", () => {
    const finding: IAutoMovieConstraintError = {
      domain: "constraint", kind: "range", severity: "error", path: "$input.footing",
      value: 0.625, expected: "a rate under declared footing", reason: "the ground ends",
      fix: "extend the ground", location: { filmTime: 0.625 },
    };
    const rate: IAutoMovieIntegrateMotionTrajectory.IFixedReadProps<IAutoMovieConstraintError>["rate"] =
      (t: number) => t > 0.5
        ? { success: false, value: null, errors: [finding] }
        : { success: true, value: { dx: [1] } };
    const result = integrateFixedMotionTrajectory<IAutoMovieConstraintError>(
      { x0: [2], start: 0, end: 1 }, rate, 0.25,
    );
    assert.equal(result.success, false);
    if (result.success) return;
    assert.deepEqual(result.errors, [finding]);
    assert.deepEqual(result.value?.times, [0, 0.25, 0.5]);
    assert.equal(result.value?.at(1).x[0], 2.5);
  });
});
