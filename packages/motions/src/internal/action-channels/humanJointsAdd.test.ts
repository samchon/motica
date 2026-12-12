import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
} from "@automovie/interface";

import { humanJointsAdd } from "./humanJointsAdd";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

const POSE: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 0, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: { head: [10, 3, -4], spine: [1, 2, 3] },
  limbs: {},
};

test("adds each angle to the held one, from zero where none is held, and leaves the rest", () => {
  const part: IAutoMovieMotionHumanPrimitive = humanJointsAdd({
    channels: ["head"],
    start: 0.5,
    end: 2,
    delta: () => ({
      head: [-3, 4, 1],
      neck: [1, -2, 3],
    }),
  });
  assert.deepEqual(
    [part.channels, part.reads, part.start, part.end],
    [["head"], ["head"], 0.5, 2],
  );
  assert.deepEqual(part.write(POSE, 1).joints, {
    head: [7, 7, -3],
    spine: [1, 2, 3],
    neck: [1, -2, 3],
  });
  // The entry posture stays reusable.
  assert.deepEqual(POSE.joints, { head: [10, 3, -4], spine: [1, 2, 3] });
});

test("reads the angles at the written second", () => {
  const part: IAutoMovieMotionHumanPrimitive = humanJointsAdd({
    channels: ["trunk"],
    start: 0,
    end: 1,
    delta: (t: number) => ({ spine: [t, 2 * t, -t] }),
  });
  assert.deepEqual(part.write(POSE, 0.25).joints.spine, [1.25, 2.5, 2.75]);
});

test("refuses at the second it writes a bone outside its channels", () => {
  const part: IAutoMovieMotionHumanPrimitive = humanJointsAdd({
    channels: ["head"],
    start: 0,
    end: 1,
    delta: (t: number) => (t < 0.5 ? { head: [1, 0, 0] } : { spine: [1, 0, 0] }),
  });
  assert.doesNotThrow((): unknown => part.write(POSE, 0.25));
  assert.throws(
    (): unknown => part.write(POSE, 0.75),
    (error: unknown): boolean =>
      isHumanMotionAbort(error) &&
      error.kind === "parameter" &&
      error.axis === "delta" &&
      error.value === "spine",
  );
});
