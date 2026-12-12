import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prefixed } from "./prefixed";

describe("prefixed", () => {
  test("returns the step's result", () => {
    const result: IAutoMovieResult<number, IAutoMovieMotionError, null> = prefixed<number, null>(
      "left.", (): IAutoMovieResult.ISuccess<number, IAutoMovieMotionError> => ({ success: true, value: 7 }),
    );
    assert.deepEqual(result, { success: true, value: 7 });
  });

  test("prefixes a refusal's axis and keeps the rest of it", () => {
    const result: IAutoMovieResult<unknown, IAutoMovieMotionError, null> = prefixed("arms.left.", () =>
        refuseHumanMotion({
          kind: "reach",
          axis: "goal",
          value: 1.2,
          feasible: { kind: "range", minimum: 0, maximum: 0.7, unit: "m" },
          reason: "too far",
          fix: "come closer",
        }),
    );
    assert.ok(!result.success);
    const error: IAutoMovieMotionError = result.errors[0]!;
    assert.equal(error.axis, "arms.left.goal");
    assert.equal(error.path, "arms.left.goal");
    assert.equal(error.kind, "reach");
    assert.equal(error.value, 1.2);
    assert.deepEqual(error.feasible, { kind: "range", minimum: 0, maximum: 0.7, unit: "m" });
    assert.equal(error.reason, "too far");
    assert.equal(error.fix, "come closer");
  });

  test("passes any other error through unchanged", () => {
    const thrown: Error = new RangeError("other");
    assert.throws(
      () =>
        prefixed("left.", (): never => {
          throw thrown;
        }),
      (error: unknown): boolean => error === thrown,
    );
  });
});
