import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTrunkTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAuthoredHumanTrunkDirection } from "./IAuthoredHumanTrunkDirection";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareAuthoredHumanTrunkDirection } from "./prepareAuthoredHumanTrunkDirection";

describe("prepareAuthoredHumanTrunkDirection", async () => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(await humanFixtureBody("m-average"), {});
  const rest: IAutoMovieVector3 = context.body.rest[AutoMovieEngineBoneIndex.hips]!;
  const posture = (yaw: number, x: number = 0): IAutoMovieMotionHumanPosture => ({
    ...context.entry.posture,
    root: { x, y: 0, z: 0 },
    yaw,
    pitch: 0,
    roll: 0,
  });
  // A target one metre ahead and one to the +X side of the opening's hips.
  const target = (track?: "live"): IAutoMovieMotionHumanTrunkTarget => ({
    type: "target",
    target: {
      type: "world",
      transform: {
        position: { x: rest.x + 1, y: rest.y, z: rest.z + 1 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    },
    ...(track === undefined ? {} : { track }),
  });

  test("holds the opening's facing turned by the heading, relative to each posture's own yaw", (): void => {
    const direction: IAuthoredHumanTrunkDirection = requireMotionValue(prepareAuthoredHumanTrunkDirection(context, undefined, posture(30), 0, 20));
    assert.equal(direction.live, false);
    assert.equal(requireMotionValue(direction.azimuth(posture(10), 0)), 40);
    assert.equal(requireMotionValue(direction.azimuth(posture(50), 1)), 0);
  });

  test("reads a frozen target's way once at the opening and states it in each posture's yaw frame", (): void => {
    const direction: IAuthoredHumanTrunkDirection = requireMotionValue(prepareAuthoredHumanTrunkDirection(context, target(), posture(0), 0));
    assert.equal(direction.live, false);
    assert.ok(Math.abs(requireMotionValue(direction.azimuth(posture(0), 0)) - 45) < 1e-9);
    // Two metres along +X the frozen way is still (1, 0, 1).
    assert.ok(Math.abs(requireMotionValue(direction.azimuth(posture(0, 2), 1)) - 45) < 1e-9);
    // Facing +X (yaw 90) the way (1, 0, 1) lies 45 degrees to the left.
    assert.ok(Math.abs(requireMotionValue(direction.azimuth(posture(90), 1)) + 45) < 1e-9);
  });

  test("re-reads a live target's way from each posture's hips", (): void => {
    const direction: IAuthoredHumanTrunkDirection = requireMotionValue(prepareAuthoredHumanTrunkDirection(context, target("live"), posture(0), 0));
    assert.equal(direction.live, true);
    // Two metres along +X the way is (-1, 0, 1).
    assert.ok(Math.abs(requireMotionValue(direction.azimuth(posture(0, 2), 1)) + 45) < 1e-9);
  });
});
