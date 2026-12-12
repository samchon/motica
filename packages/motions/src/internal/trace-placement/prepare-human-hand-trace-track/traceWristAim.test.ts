import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieVector3 } from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { traceWristAim } from "./traceWristAim";

const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const target: IAutoMovieVector3 = { x: 0.02, y: 0, z: 0 };
const initial: IAutoMovieMotionError = toHumanMotionError({
  kind: "reach", axis: "arm", value: 0,
  reason: "the opening is near extension", fix: "bring the hand nearer",
}, 1, origin, "warning");
const final: IAutoMovieMotionError = toHumanMotionError({
  kind: "reach", axis: "arm", value: 0.02,
  reason: "the correction reaches the wrist limit", fix: "shorten the trace",
}, 1, target, "warning");

test("a corrected wrist keeps the warnings in observation order", (): void => {
  const result: ReturnType<typeof traceWristAim> = traceWristAim(
    origin, target, 1e-6,
    (point: IAutoMovieVector3): ReturnType<Parameters<typeof traceWristAim>[3]> => ({
      success: true, value: point, warnings: [point.x === 0 ? initial : final],
    }),
  );
  assert.equal(result.success, true);
  assert.deepEqual(result.value.position, target);
  assert.equal(result.value.gap, 0);
  assert.deepEqual(result.warnings, [initial, final]);
});

test("a failed wrist correction keeps earlier observations and the original rejection", (): void => {
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach", axis: "wrist", value: target,
    reason: "the wrist cannot turn that far", fix: "shorten the trace",
  }, 1, target);
  const result: ReturnType<typeof traceWristAim> = traceWristAim(
    origin, target, 1e-6,
    (point: IAutoMovieVector3): ReturnType<Parameters<typeof traceWristAim>[3]> =>
      point.x === 0
        ? { success: true, value: point, warnings: [initial] }
        : { success: false, value: null, errors: [error], warnings: [final] },
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors, [error]);
  assert.deepEqual(result.warnings, [initial, final]);
});
