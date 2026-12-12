import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { prepareHumanLiveGazeKeys } from "./prepareHumanLiveGazeKeys";

test("a lost gaze target retains the verified hold and its ordered findings", (): void => {
  const lost: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach",
    axis: "target",
    value: 2,
    reason: "the target leaves the frame",
    fix: "hold the target in view",
  }, 2);
  const near: IAutoMovieMotionError = { ...lost, severity: "warning", reason: "near the edge" };
  const edge: IAutoMovieMotionError = { ...near, reason: "at the edge" };
  interface IKey {
    time: number;
  }
  const placed: ReturnType<typeof prepareHumanLiveGazeKeys<IKey>> =
    prepareHumanLiveGazeKeys<IKey>(
      ["head"],
      [0, 1, 2],
      (time: number): IAutoMovieResult<IKey, IAutoMovieMotionError, null> =>
        time === 2
          ? { success: false, value: null, warnings: [edge], errors: [lost] }
          : { success: true, value: { time }, warnings: time === 1 ? [near] : [] },
      (): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 }),
    );
  assert.ok(!placed.success);
  assert.deepEqual(placed.value, { times: [0, 1], keys: [{ time: 0 }, { time: 1 }] });
  assert.deepEqual(placed.warnings, [near, edge]);
  assert.equal(placed.errors[0], lost);
});
