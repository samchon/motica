import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPlay,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanPosture,
} from "../index";
import { prepareHumanCollidersPlaced } from "../internal/collider-placement/prepareHumanCollidersPlaced";
import { prepareSupportedInstrument } from "../internal/instrument-performance/prepareSupportedInstrument";
import { instrumentGuitarVoiceFixture } from "../internal/test/motions/authoring/instrumentGuitarVoiceFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { testAffordance } from "../internal/test/motions/testAffordance";

/**
 * A strap carries the stock guitar while two free hands fret and strum.
 *
 * Scenarios:
 * 1. Both instrument anchors meet the strap, the shoulder bears it, and the
 *    shown tips meet a stopped fret crossing and the opposite soundboard.
 * 2. Translating one strap anchor breaks the physical connection and refuses
 *    the score before either hand is fitted.
 * 3. A distinct finite lower-rim face admits the seated thigh beneath it
 *    and refuses a gap between the thigh and the guitar.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names two body supports, externally measured points and the physical refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls public Handling.play with an attached instrument and samples the two digital chains. Checks finite lap bearing at its owning admission.
 * @evidence contracts/development/testing.md#independent-expectations Computes fret and soundboard targets from the stock string geometry and stages the strap and lap from convex collider support points.
 */
test("A supported guitar keeps its mount while both hands play actual strings", async () => {
  const body = await humanFixtureBody("m-average");
  const fixture = instrumentGuitarVoiceFixture(body, "left", {
    fret: 12,
    yaw: -90,
    point: { x: 0, y: 1.12, z: 0.52 },
    joints: {
      leftIndexProximal: [35, 0, 0], leftIndexIntermediate: [30, 0, 0], leftIndexDistal: [20, 0, 0],
      leftMiddleProximal: [35, 0, 0], leftMiddleIntermediate: [30, 0, 0], leftMiddleDistal: [20, 0, 0],
    },
  });
  const { entry } = fixture.context;
  const stock = fixture.context.prop("guitar").prop;
  const { fixed, ...unmounted } = stock;
  assert.equal(fixed, true);
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const down = AutoMovieEngineMath.rotationBetween(up, { x: 0, y: -1, z: 0 });
  function boneFrame(context: IAutoMovieMotionHumanActionContext, name: AutoMovieHumanoidBone): IAutoMovieRigidTransform {
    const bone = body.poseResolution.prepareBones([name]).map(context.entry.pose)[AutoMovieEngineBoneIndex[name]]!;
    return { position: bone.worldPosition, rotation: bone.worldRotation };
  }
  function top(context: IAutoMovieMotionHumanActionContext, name: AutoMovieHumanoidBone): IAutoMovieVector3 {
    const reads = prepareHumanCollidersPlaced(body, [name], ({ shapes }) =>
      shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeSurfaceAnchor));
    const bones = body.poseResolution.prepareBones([name]).map(context.entry.pose);
    const points = reads(bones).flatMap(({ pose, prepared }) => prepared.map(
      (surface): IAutoMovieVector3 => surface(pose, AutoMovieEngineRigidTransform.prepareLocalDirection(pose)(up)).point,
    ));
    assert.ok(points.length > 0);
    return points.reduce((a, b) => a.y > b.y ? a : b);
  }
  const base = boneFrame(fixture.context, "chest");
  const guitar: IAutoMovieMotionHumanProp = {
    ...unmounted,
    worn: { subject: fixture.context.subject, bone: "chest", offset: AutoMovieEngineRigidTransform.prepareRelative(base)(stock.frame) },
  };
  const anchors = [
    { instrument: "strapTail", strap: "tail" },
    { instrument: "strapHeel", strap: "heel" },
  ] as const;
  const point = AutoMovieEngineRigidTransform.preparePoint(stock.frame);
  const shoulder = top(fixture.context, body.surfaces.regions.shoulderLeft.bone);
  const strap: IAutoMovieMotionHumanProp = {
    subject: "strap",
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity() },
    worn: {
      subject: fixture.context.subject,
      bone: "chest",
      offset: AutoMovieEngineRigidTransform.inverse(base),
    },
    points: {},
    affordances: [
      testAffordance("shoulder", "surface", shoulder, down, { width: 0.08, depth: 0.08 }),
      ...anchors.map((joint) => testAffordance(joint.strap, "hook", point(
        stock.affordances!.find(({ id }) => id === joint.instrument)!.frame.translation,
      ))),
    ],
  };
  const times = ["string5", "string4", "string3", "string2"].map((site, index) => ({
    stop: 0.125, sound: 0.375 + index / 16, site,
  }));
  const beat = { time: 0.25, duration: 0.5 } as const;
  const params: IAutoMovieMotionHumanPlay = {
    instrument: fixture.instrument,
    notes: [
      { ...beat, pitch: 57, digit: "indexTip", fretTiming: times[0]! },
      { ...beat, pitch: 50, fretTiming: times[1]! },
      { ...beat, pitch: 55, fretTiming: times[2]! },
      { ...beat, pitch: 71, digit: "middleTip", fretTiming: times[3]! },
    ],
    strums: [{ time: 0.25, start: 0.25, end: 0.625 }],
    support: { type: "strap", strap: strap.subject, side: "left", shoulder: "shoulder", anchors },
  };
  const options = { posture: entry.posture, offset: fixture.context.offset, subject: fixture.context.subject };
  const context = motionActionContext(body, params, { ...options, props: [guitar, strap] });
  const motion = requireMotionValue(AutoMovieMotionHumanHandling.play(context));
  assert.ok(motion.contacts.some(({ region, material }) => region === "shoulderLeft" && material !== undefined));
  assert.equal(motion.inputs.length, 0, "the wearer's own instrument is read from its mounting bone");
  assert.equal(motion.holds.length, 0);
  const cue = (name: string): number => motion.events.find((item) => item.name === name)!.time;
  assert.ok(Math.abs(cue("strumStart1") - cue("play") - 0.25) < 1e-12);
  assert.ok(Math.abs(cue("strumEnd1") - cue("play") - 0.625) < 1e-12);
  const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
  const show = AutoMovieMotionHumanPosture.prepareDisplay(body, entry.pose);
  const pose = show(read(cue("note1"), [], undefined, entry.posture));
  const left = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "left", "indexTip");
  const right = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "indexTip");
  assert.ok(AutoMovieEngineVector3.distance(left(pose).point, fixture.stop("string5", 12)) <= AutoMovieEngineFilmTolerance.RIGID);
  assert.ok(AutoMovieEngineVector3.distance(right(pose).point, fixture.sound("string5")) <= AutoMovieEngineFilmTolerance.RIGID);

  const disconnected: IAutoMovieMotionHumanProp = {
    ...strap,
    affordances: strap.affordances!.map((site) => site.id === "tail"
      ? { ...site, frame: { ...site.frame, translation: { ...site.frame.translation, y: site.frame.translation.y + 0.02 } } }
      : site),
  };
  assert.equal(readMotionFinding(
    AutoMovieMotionHumanHandling.play(motionActionContext(body, params, { ...options, props: [guitar, disconnected] })),
  ).axis, "support.anchors[0]");
  const seated = motionActionContext(body, {}, {
    ...options, base: { kind: "seated" },
    posture: { ...entry.posture, joints: { ...entry.posture.joints, leftUpperLeg: [85, 0, 0], leftLowerLeg: [85, 0, 0] } },
  });
  const rim = stock.affordances!.find(({ id }) => id === "lap")!.frame;
  const lapPose = AutoMovieEngineRigidTransform.prepareCompose({ position: top(seated, "leftUpperLeg"), rotation: down })(
    AutoMovieEngineRigidTransform.inverse({ position: rim.translation, rotation: rim.rotation }),
  );
  const lapBase = boneFrame(seated, "leftUpperLeg");
  const lap: IAutoMovieMotionHumanPlay.ILap = { type: "lap", side: "left", site: "lap" };
  for (const gap of [0, 0.02]) {
    const frame = { ...lapPose, position: { ...lapPose.position, y: lapPose.position.y + gap } };
    const prop: IAutoMovieMotionHumanProp = {
      ...unmounted, frame,
      worn: { subject: seated.subject, bone: "leftUpperLeg", offset: AutoMovieEngineRigidTransform.prepareRelative(lapBase)(frame) },
    };
    const read: IAutoMovieMotionHumanPropReader = { prop, frame: (): IAutoMovieRigidTransform => frame };
    const supported: ReturnType<typeof prepareSupportedInstrument> = prepareSupportedInstrument(seated, read, lap);
    if (gap === 0)
      assert.equal(requireMotionValue(supported).contact.material?.bone, "leftUpperLeg");
    else
      assert.equal(readMotionFinding(supported).axis, "support");
  }
});
