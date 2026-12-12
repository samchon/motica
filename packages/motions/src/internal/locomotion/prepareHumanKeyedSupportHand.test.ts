import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionHumanPreparedLimb } from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * An exact palm has a stationary wrist channel between fitted posture keys.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The supported palm is on a plane through the displayed entry palm while the head changes pose.
 * @evidence contracts/development/testing.md#behavioral-verification The public support command emits an arm track whose wrist stays at one point through the fixed palm window.
 * @evidence contracts/development/testing.md#independent-expectations The whole held hand keeps the original wrist position on its observed entry plane between the posture keys.
 */
test.each(["bear", "grip"] as const)("pins a fixed hand between keyed postures during %s", async (kind) => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const palm = body.surfaces.regions.palmRight;
  const bones = body.poseResolution.resolveMap(context.entry.pose);
  const hand = bones[AutoMovieEngineBoneIndex[palm.bone]]!;
  const point = AutoMovieEngineVector3.add(
    hand.worldPosition,
    AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, palm.point),
  );
  const outward = AutoMovieEngineVector3.scale(
    AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, palm.normal),
    -1,
  );
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [{ name: "hold", length: 1, fixed: true }],
  }));
  const support: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.support(context, {
    phases,
    contacts: [{
      kind,
      effector: { type: "hand", side: "right", surface: "palm" },
      target: {
        type: "world",
        transform: {
          position: point,
          rotation: AutoMovieEngineMath.rotationBetween({ x: 0, y: 1, z: 0 }, outward),
        },
      },
    }],
    keys: [{
      time: "end",
      posture: { yaw: 0, pitch: 0, roll: 0, lift: 0, joints: { neck: [5, 0, 0] } },
    }],
    balance: "free",
  }));
  const arm = support.tracks.find((track): track is IAutoMovieMotionHumanPreparedLimb =>
    track.type === "limb" && track.limb === "rightArm",
  );
  assert.ok(arm);
  const wrist = prepareReadPreparedVector(arm.position);
  for (const time of [0, 0.4, 1])
    assert.ok(
      AutoMovieEngineVector3.distance(wrist(time), hand.worldPosition) <=
        AutoMovieEngineFilmTolerance.SITE,
    );
});
