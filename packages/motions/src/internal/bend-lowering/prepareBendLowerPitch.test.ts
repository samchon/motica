import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { DEEPEST } from "./DEEPEST";
import { prepareBendLowerPitch } from "./prepareBendLowerPitch";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("prepareBendLowerPitch", () => {
  test("returns zero for targets already in reach and increases pitch monotonically for lower targets", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const entry = motionActionContext(body, {}).entry;
    const upright: IAutoMovieMotionHumanPosture = entry.posture;
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      entry.pose,
    );
    const shoulder: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const pitchOf: ReturnType<typeof prepareBendLowerPitch> = prepareBendLowerPitch(body, "right", "stoop");

    const nearTarget: IAutoMovieVector3 = {
      x: shoulder.x,
      y: shoulder.y - 0.3,
      z: shoulder.z + 0.2,
    };
    assert.equal(requireMotionValue(pitchOf(upright, nearTarget, 0.05)), 0);

    const midTarget: IAutoMovieVector3 = {
      x: shoulder.x,
      y: 0.55,
      z: shoulder.z + 0.35,
    };
    const lowTarget: IAutoMovieVector3 = {
      x: shoulder.x,
      y: 0.35,
      z: shoulder.z + 0.35,
    };
    const midPitch: number = requireMotionValue(pitchOf(upright, midTarget, 0.05));
    const lowPitch: number = requireMotionValue(pitchOf(upright, lowTarget, 0.05));
    assert.ok(midPitch > 0 && midPitch <= DEEPEST);
    assert.ok(lowPitch > midPitch && lowPitch <= DEEPEST);
  });

  test("refuses targets beyond reach with a reach refusal on target", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const upright: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const pitchOf: ReturnType<typeof prepareBendLowerPitch> = prepareBendLowerPitch(body, "right", "stoop");
    const target: IAutoMovieVector3 = { x: 0, y: 0.5, z: 5 };
    const result: ReturnType<typeof pitchOf> = pitchOf(upright, target, 0.05);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "reach");
    assert.equal(result.errors[0]?.axis, "target");
    assert.deepEqual(result.errors[0]?.location?.point, target);
  });
});
