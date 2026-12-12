import assert from "node:assert/strict";
import { test } from "vitest";

import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanGymnastics,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { AutoMovieMotionHumanHandFrame } from "../authoring/AutoMovieMotionHumanHandFrame";
import { stagedHangHoldName } from "../internal/suspension-exercise/stagedHangHoldName";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { AutoMovieMotionHumanGymnastics } from "./AutoMovieMotionHumanGymnastics";

/**
 * A bar routine keeps two held sites and times whole cycles after its draw.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The test names two distinct holds offset along the one bar and the fixed draw into two cycles.
 * @evidence contracts/development/testing.md#behavioral-verification The action's plan reports the turn cue, the four bottom cues and the two unbroken grip windows.
 * @evidence contracts/development/testing.md#independent-expectations Each cycle passes below the bar twice, with adjacent passages a half-period apart.
 */
test("draws off a dead hang on two offset grips and times complete bar cycles", async () => {
  const body = await humanFixtureBody("m-average");
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0.5, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    limbs: {},
    joints: { leftUpperArm: [170, 0, 0], rightUpperArm: [170, 0, 0] },
  };
  const rotation = AutoMovieEngineQuaternion.identity();
  const sides = ["left", "right"] as const;
  const entered = motionActionContext(body, {}, { posture });
  const grasps = sides.map((side) => AutoMovieMotionHumanHandFrame.prepareOfPose(
    body, side, "grip",
  )(entered.entry.pose).point);
  const centre = AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(grasps[0]!, grasps[1]!), 0.5);
  const bar: IAutoMovieMotionHumanProp = {
    subject: "bar",
    fixed: true,
    frame: { position: centre, rotation },
    points: {},
    affordances: [testAffordance("bar", "bar", { x: 0, y: 0, z: 0 })],
  };
  const holds = sides.map((side, index): IAutoMovieMotionHumanBase.IHold => ({
    effector: { type: "hand", side },
    kind: "grip",
    target: {
      type: "offset",
      of: { type: "site", entity: "bar", site: "bar" },
      transform: { position: AutoMovieEngineVector3.subtract(grasps[index]!, centre), rotation },
    },
  }));
  const supports = sides.map((side, index): IAutoMovieMotionHumanEntryState.ISupport => ({
    kind: "grip",
    part: `${side}Hand`,
    support: { kind: "prop", subject: "bar", point: stagedHangHoldName("bar", holds[index]!.target) },
  }));
  const params: IAutoMovieMotionHumanGymnastics.IBarSwing = {
    holds,
    amplitude: 25,
    count: 2,
    draw: 0.5,
    toward: "forward",
  };
  const context = motionActionContext(body, params, {
    posture,
    props: [bar],
    supports,
    base: { kind: "hanging" },
  });
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(
    AutoMovieMotionHumanGymnastics.barSwing(context),
  );
  assert.equal(plan.events.find(({ name }) => name === "swing")?.time, 0.5);
  assert.equal(plan.decisive, "bottom1");
  const bottom = plan.events.filter(({ name }) => name.startsWith("bottom"));
  assert.equal(bottom.length, 4);
  assert.ok(Math.abs(bottom[1]!.time - bottom[0]!.time - (plan.end - 0.5) / 4) < 1e-9);
  assert.deepEqual(plan.contacts.map(({ part, start, end }) => [part, start, end]), [
    ["leftHand", 0, 1],
    ["rightHand", 0, 1],
  ]);
  assert.equal(
    readMotionFinding(
      AutoMovieMotionHumanGymnastics.barSwing({ ...context, params: { ...params, count: 0.5 } }),
    ).axis,
    "count",
  );
});
