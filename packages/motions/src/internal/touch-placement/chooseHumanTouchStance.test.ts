import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { chooseHumanTouchStance } from "./chooseHumanTouchStance";

function reachMiss(side: string, time: number): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: "reach",
    axis: side,
    value: time,
    reason: "the hand cannot reach the top edge",
    fix: "lower the edge",
  }, time);
}

test("keeps every refused reach with its original time and stops on an invalid hand shape", (): void => {
  const first: IAutoMovieMotionError = reachMiss("left", 1);
  const second: IAutoMovieMotionError = reachMiss("right", 2);
  const invalid: IAutoMovieMotionError = {
    ...second, kind: "parameter", axis: "shape", path: "shape", value: "fist",
    reason: "the hand must be open", fix: "open the hand",
  };
  const result: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    chooseHumanTouchStance<IAutoMovieMotionError, number>({
      candidates: [first, second, invalid, first],
      reach: (error: IAutoMovieMotionError): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =>
        ({ success: false, value: null, errors: [error] }),
    });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors, [first, second, invalid]);
});

test("an admitted alternative retains warnings in order without the rejected reach", (): void => {
  const miss: IAutoMovieMotionError = reachMiss("left", 1);
  const earlier: IAutoMovieMotionError = { ...miss, severity: "warning" };
  const later: IAutoMovieMotionError = { ...reachMiss("right", 2), severity: "warning" };
  const tried: number[] = [];
  const result: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    chooseHumanTouchStance({
      candidates: [1, 2, 3],
      reach: (candidate: number): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
        tried.push(candidate);
        return candidate === 1
          ? { success: false, value: null, errors: [miss], warnings: [earlier] }
          : { success: true, value: candidate, warnings: [later] };
      },
    });
  assert.deepEqual(tried, [1, 2]);
  assert.equal(result.success, true);
  assert.equal(result.value, 2);
  assert.deepEqual(result.warnings, [earlier, later]);
});
