import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { HUMAN_TRUNK_POSE_RHYTHM } from "../compose/HUMAN_TRUNK_POSE_RHYTHM";
import { preparePickUpPostureShoulder } from "../prop-handling/preparePickUpPostureShoulder";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanTrunkPoseBend } from "../trunk-pose/prepareHumanTrunkPoseBend";
import { prepareWardrobeFootOutboard } from "./prepareWardrobeFootOutboard";
import { wardrobeFootSideBend } from "./wardrobeFootSideBend";

/**
 * Read the shoulder room at two actual trunk leans and include the wrist's
 * inward chord when the hand works close beside the thigh.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Places the native shoulder at each fitted bend on the same measured body.
 * @evidence contracts/development/testing.md#independent-expectations The shoulder follows the display skeleton and an inward wrist needs more lateral room than an outboard wrist.
 */
test("reserves the inward arm chord at each actual lean", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const posture = context.entry.posture;
  const left = body.rest[AutoMovieEngineBoneIndex.leftUpperArm]!;
  const right = body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!;
  const outward = AutoMovieEngineVector3.normalize({ x: left.x - right.x, y: 0, z: 0 });
  const shoulderAt = preparePickUpPostureShoulder(context, "left");
  const shoulder = shoulderAt(posture);
  const required = prepareWardrobeFootOutboard(body, "left", shoulder, outward);
  const far: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(shoulder, outward, 0.1);
  const inside: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(shoulder, outward, -0.04);
  const clearance = required(posture, inside);
  assert.ok(clearance > required(posture, far));
  const lean = prepareHumanTrunkPoseBend(body, {
    lumbar: HUMAN_TRUNK_POSE_RHYTHM.lumbar,
    thoracic: HUMAN_TRUNK_POSE_RHYTHM.thorax,
    cervical: 0,
  });
  for (const pitch of [18, 38]) {
    const offset = (bend: number): number => AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(shoulderAt(lean(posture, pitch, bend)), shoulder),
      outward,
    );
    const room = 25;
    const admitted = wardrobeFootSideBend(clearance, room, offset);
    assert.ok(offset(admitted) >= Math.min(clearance, offset(room)) - 1e-10);
  }
});
