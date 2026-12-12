import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type { IAutoMovieQuaternion } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IStance } from "../pickup/pick-up-posture/IStance";
import { preparePickUpPostureShoulder } from "../prop-handling/preparePickUpPostureShoulder";
import { humanReachStance } from "./humanReachStance";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

describe("humanReachStance", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const rightHand = body.rest[AutoMovieEngineBoneIndex.rightHand]!;
  const rightShoulder = body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!;

  test("returns null when the entry posture already reaches every stop", () => {
    const closeStop = {
      x: rightShoulder.x,
      y: rightShoulder.y - 0.15,
      z: rightShoulder.z + 0.25,
    };
    assert.equal(requireMotionValue(humanReachStance(context, "right", IDENTITY, [closeStop])), null);
  });

  test("adjusts stance when a stop lies below standing arm reach near the floor", () => {
    const lowStop = {
      x: rightHand.x,
      y: 0.15,
      z: rightShoulder.z + 0.3,
    };
    const stance: IStance | null = requireMotionValue(humanReachStance(context, "right", IDENTITY, [lowStop]));
    const shoulderOf = preparePickUpPostureShoulder(context, "right");
    assert.ok(stance !== null);
    assert.ok(shoulderOf(stance.posture).y < shoulderOf(context.entry.posture).y);
  });
});
