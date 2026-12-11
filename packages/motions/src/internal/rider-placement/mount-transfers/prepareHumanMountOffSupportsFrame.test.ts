import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { prepareHumanMountOffSupportsFrame } from "./prepareHumanMountOffSupportsFrame";

function frame(t: number): IAutoMovieRigidTransform {
  return { position: { x: t, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

test("retains the opening advice and refuses a missing stirrup on its release clock", (): void => {
  const warning: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "stirrup", value: "left",
    reason: "The stirrup is near its travel limit.",
    fix: "Reduce the travel.",
  }, 4, frame(4).position, "warning");
  const error: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "stirrup", value: "left",
    reason: "The tread has no pose at release.",
    fix: "Keep the stirrup through release.",
  }, 4.5, frame(4.5).position);
  const times: number[] = [];
  function measure(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    times.push(t);
    return t === 4.5
      ? { success: false, value: null, errors: [error] }
      : { success: true, value: frame(t), warnings: [warning] };
  }
  const result: ReturnType<typeof prepareHumanMountOffSupportsFrame> =
    prepareHumanMountOffSupportsFrame(measure, 4, 0.5, frame(7));
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0], error);
  assert.equal(result.warnings?.[0], warning);
  assert.deepEqual(times, [4, 4.5]);
});

test("holds the release frame without consulting the carrier after release", (): void => {
  const times: number[] = [];
  function read(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    times.push(t);
    return { success: true, value: frame(t) };
  }
  const result: ReturnType<typeof prepareHumanMountOffSupportsFrame> =
    prepareHumanMountOffSupportsFrame(read, 4, 0.5, frame(7));
  assert.ok(result.success);
  assert.deepEqual(result.value.at(0.25), frame(7.25));
  const count: number = times.length;
  assert.deepEqual(result.value.at(0.5), frame(7.5));
  assert.deepEqual(result.value.at(2), frame(7.5));
  assert.equal(times.length, count);
  assert.ok(times.every((time: number): boolean => time >= 4 && time <= 4.5));
});
