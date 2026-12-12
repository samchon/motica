import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypePhone } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFingerActs,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPosture,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { prepareHumanFrame } from "../internal/reference-frames/prepareHumanFrame";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/**
 * A free thumb types two keys while the other hand moves the stock phone.
 *
 * Scenarios:
 * 1. The displayed thumb lies on the authored phone material through the
 *    dwell, in shuffled reads, and the key cues stay on the authored clock.
 * 2. A tap outside the finite screen or a tap by the holder is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the held device, timed taps, material hold and both refusal cases.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares public FingerActs.text with a stock phone and reads the displayed bones and pad at both dwells.
 * @evidence contracts/development/testing.md#independent-expectations Reconstructs the screen from the displayed holding hand and its measured entry offset, then applies each authored key in that moving screen.
 */
test("The free thumb follows a held screen across both text dwells", async () => {
  const body = await humanFixtureBody("m-average");
  const approach: number = 0.4;
  const dwell: number = 0.1;
  const lift: number = 0.1;
  const settle: number = 0.3;
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0, limbs: {},
    joints: {
      leftUpperArm: [35, 10, 0], leftLowerArm: [75, 0, 0],
      rightUpperArm: [35, 10, 0], rightLowerArm: [75, 0, 0],
    },
  };
  const show = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const pose: IAutoMoviePose = show(posture);
  const hand = body.poseResolution.prepareBones(["leftHand", "rightHand"]).map;
  const frame = (pose: IAutoMoviePose, side: "leftHand" | "rightHand"): IAutoMovieRigidTransform => {
    const { worldPosition, worldRotation } = hand(pose)[AutoMovieEngineBoneIndex[side]]!;
    return { position: worldPosition, rotation: worldRotation };
  };
  const pad = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "thumbPad");
  const near = pad(pose);
  const touched = pad(show({ ...posture, joints: { ...posture.joints, rightThumbDistal: [8, 0, 0] } }));
  const screenFrame: IAutoMovieRigidTransform = {
    position: touched.point,
    rotation: AutoMovieEngineMath.rotationBetween(
      { x: 0, y: 1, z: 0 },
      AutoMovieEngineVector3.scale(touched.normal, -1),
    ),
  };
  const model = requireArchetypeFixture(AutoMovieArchetypePhone.create());
  const display = model.affordance("screen");
  const local: IAutoMovieRigidTransform = {
    position: display.frame.translation, rotation: display.frame.rotation,
  };
  const origin: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(screenFrame)(
    AutoMovieEngineRigidTransform.inverse(local),
  );
  const phone = AutoMovieMotionHumanObject.prop("phone", model, origin);
  const site: IAutoMovieMotionFrameTargetSite = { type: "site", entity: "phone", site: "screen" };
  const target = AutoMovieEngineRigidTransform.prepareRelative(screenFrame)({
    position: near.point, rotation: screenFrame.rotation,
  });
  const hover: IAutoMovieRigidTransform = {
    ...target,
    position: { ...target.position, y: Math.max(0.002, target.position.y) },
  };
  const first: AutoMovieMotionHumanFingerActs.IThumbTap = {
    side: "right", key: site,
    hover: { type: "offset", of: site, transform: hover },
    approach, dwell, lift,
  };
  const shift = { ...origin, position: { ...origin.position, z: origin.position.z + 0.015 } };
  const wrist = AutoMovieEngineRigidTransform.prepareRelative(screenFrame)(frame(pose, "rightHand"));
  const params: AutoMovieMotionHumanFingerActs.IText = {
    held: {
      prop: "phone", screen: "screen", wrist,
      move: { frame: { type: "world", transform: {
        position: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity(),
      } }, pose: shift },
    },
    taps: [first, first], settle,
  };
  const context = motionActionContext(body, params, { posture, holds: { left: "phone" }, props: [phone] });
  const motion: Extract<ReturnType<typeof AutoMovieMotionHumanFingerActs.text>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanFingerActs.text(context));
  assert.equal(motion.decisive, "tap2");
  const windows = motion.contacts.filter(({ region }) => region === "thumbPadRight");
  assert.equal(windows.length, 2);
  const heldOffset = AutoMovieEngineRigidTransform.prepareRelative(frame(pose, "leftHand"))(origin);
  const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
  const inputs = motion.inputs.map(({ target, delay }) => ({
    sample: prepareHumanFrame(context, target)().sample, delay: delay ?? 0,
  }));
  function readScreen(t: number): IAutoMovieRigidTransform {
    const at: IAutoMoviePose = show(read(
      t,
      inputs.map((input: (typeof inputs)[number]): IAutoMovieMotionFrameSample =>
        requireMotionValue(input.sample(t - input.delay))),
      undefined,
      posture,
    ));
    const held: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(frame(at, "leftHand"))(heldOffset);
    const screen: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(held)(local);
    assert.ok(AutoMovieEngineVector3.distance(pad(at).point, screen.position) < AutoMovieEngineFilmTolerance.SITE);
    return screen;
  }
  const later = readScreen((windows[1]!.start + windows[1]!.end) * motion.end / 2);
  const earlier = readScreen((windows[0]!.start + windows[0]!.end) * motion.end / 2);
  assert.ok(AutoMovieEngineVector3.distance(later.position, earlier.position) > AutoMovieEngineFilmTolerance.SITE);
  assert.deepEqual(
    motion.events.filter(({ name }) => /^tap\d$/.test(name)).map(({ time }) => time),
    [approach, approach + dwell + lift + approach],
  );
  for (const [tap, axis] of [
    [{ ...first, side: "left" }, "taps[0].side"],
    [{ ...first, key: { type: "offset", of: site, transform: {
      position: { x: display.width!, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity(),
    } } }, "taps[0].key"],
  ] as const) {
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFingerActs.text({ ...context, params: { ...params, taps: [tap, first] } }),
    );
    assert.equal(refusal.axis, axis);
  }
});
