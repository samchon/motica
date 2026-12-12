import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareMeasureHumanGaze } from "./prepareMeasureHumanGaze";

/** A fixed point 3 m from the eyes, 120 degrees to the performer's left, level. */
async function behindLeft(): Promise<{ context: IAutoMovieMotionHumanActionContext; target: IAutoMovieMotionFrameTarget }> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const bones: IAutoMovieResolvedBones = body.poseResolution.prepareBones(["leftEye", "rightEye"]).map(context.entry.pose);
  const eyes: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    bones[AutoMovieEngineBoneIndex.leftEye]!.worldPosition,
    bones[AutoMovieEngineBoneIndex.rightEye]!.worldPosition,
  )(0.5);
  // Facing +Z with the left at +X.
  const angle: number = (120 * Math.PI) / 180;
  const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(eyes, {
    x: 3 * Math.sin(angle),
    y: 0,
    z: 3 * Math.cos(angle),
  });
  return { context, target: { type: "world", transform: { position: point, rotation: { x: 0, y: 0, z: 0, w: 1 } } } };
}

function near(value: number, expected: number, slack: number = 1e-9): boolean {
  return Math.abs(value - expected) <= slack;
}

test("measures the direction and each part's turn time from the split", async (): Promise<void> => {
  const { context, target }: Awaited<ReturnType<typeof behindLeft>> = await behindLeft();
  const measured: IAutoMovieMotionHumanLook.IMeasured = requireMotionValue(prepareMeasureHumanGaze(context, { target })(0));
  assert.ok(near(measured.yaw, 120, 1e-6), `${measured.yaw}`);
  assert.ok(near(measured.pitch, 0, 1e-6), `${measured.pitch}`);
  // The eyes saccade over twice their 15 degrees, 21 + 2.2 x 30 ms; the head
  // turns its 60, 0.15 + 0.004 x 60 s; the trunk its capped 40, 0.31 s.
  assert.ok(near(measured.eyes, 0.087));
  assert.ok(near(measured.head, 0.39));
  assert.ok(near(measured.trunk, 0.31));
});

test("starts a cued head and trunk the cued lag after the eyes", async (): Promise<void> => {
  const { context, target }: Awaited<ReturnType<typeof behindLeft>> = await behindLeft();
  const plain: IAutoMovieMotionHumanLook.IMeasured = requireMotionValue(prepareMeasureHumanGaze(context, { target })(0));
  const cued: IAutoMovieMotionHumanLook.IMeasured = requireMotionValue(prepareMeasureHumanGaze(context, { target, cue: "seen" })(0));
  assert.equal(cued.eyes, plain.eyes);
  assert.ok(near(cued.head, plain.head + 0.0325));
  assert.ok(near(cued.trunk, plain.trunk + 0.0325));
});
