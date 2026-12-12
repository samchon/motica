import type { IAutoMovieConstraintError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { warpPrepareSkew } from "./warpPrepareSkew";

describe("warpPrepareSkew", (): void => {
  test("a missing interior sample leaves no normalizing length", (): void => {
    const missing: IAutoMovieConstraintError = {
      domain: "constraint", kind: "range", severity: "error", path: "path", value: 1,
      reason: "The frame is absent.", expected: "A pose at each step.", fix: "Supply the missing pose.",
    };
    const warning: IAutoMovieConstraintError = { ...missing, severity: "warning", value: 0 };
    const times: number[] = [];
    function path(t: number): IAutoMovieResult<IAutoMovieVector3, IAutoMovieConstraintError, null> {
      times.push(t);
      return t === 1
        ? { success: false, value: null, errors: [missing] }
        : { success: true, value: { x: t, y: 0, z: 0 }, warnings: [warning] };
    }
    const result: ReturnType<typeof warpPrepareSkew<IAutoMovieConstraintError>> =
      warpPrepareSkew(path, 0, 2, 1);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0], missing);
    assert.deepEqual(result.warnings, [warning]);
    assert.deepEqual(times, [0, 1]);
  });
  test("weights by cumulative chord length, not by time", (): void => {
    // Travels 3 m in the first second and 1 m in the second.
    function path(t: number): IAutoMovieVector3 {
      return { x: t <= 1 ? 3 * t : 3 + (t - 1), y: 0, z: 0 };
    }
    const result: ReturnType<typeof warpPrepareSkew<never>> = warpPrepareSkew(path, 0, 2, 1);
    assert.ok(result.success);
    const skew: (t: number) => number = result.value;
    assert.equal(skew(0), 0);
    assert.equal(skew(1), 0.75);
    assert.equal(skew(0.5), 0.375);
    assert.equal(skew(1.5), 0.875);
    assert.equal(skew(2), 1);
  });
  test("clamps outside the window", (): void => {
    const result: ReturnType<typeof warpPrepareSkew<never>> = warpPrepareSkew((t: number): IAutoMovieVector3 => ({ x: t, y: 0, z: 0 }), 1, 2, 0.25);
    assert.ok(result.success);
    const skew: (t: number) => number = result.value;
    assert.equal(skew(-1), 0);
    assert.equal(skew(9), 1);
  });
  test("falls back to the minimum-jerk share for a path that never moves", (): void => {
    const result: ReturnType<typeof warpPrepareSkew<never>> = warpPrepareSkew((): IAutoMovieVector3 => ({ x: 1, y: 1, z: 1 }), 0, 2, 0.5);
    assert.ok(result.success);
    const skew: (t: number) => number = result.value;
    assert.equal(skew(1), 0.5);
    assert.ok(Math.abs(skew(0.5) - (10 / 64 - 15 / 256 + 6 / 1024)) < 1e-15);
  });
  test("refuses a window that does not advance and a step that is not positive", (): void => {
    assert.equal(warpPrepareSkew((): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 }), 1, 1, 0.1).success, false);
    assert.equal(warpPrepareSkew((): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 }), 0, 1, 0).success, false);
  });
});
