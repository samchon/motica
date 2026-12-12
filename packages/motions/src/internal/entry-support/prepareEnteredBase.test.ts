import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { humanMotionDrives } from "../held-stroke/humanMotionDrives";
import { prepareEnteredBase } from "./prepareEnteredBase";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareEnteredBase", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const phases = { end: 1.5 } as IAutoMovieMotionHumanBase.IEntered["phases"];
  const pose: IAutoMoviePose = {
    skeleton: body.skeleton.id,
    root: null,
    joints: [
      { bone: "leftLowerLeg", flexion: 30, abduction: 0, twist: 0 },
      { bone: "leftLowerArm", flexion: 60, abduction: 0, twist: 0 },
      { bone: "leftIndexProximal", flexion: 20, abduction: 0, twist: 0 },
      { bone: "rightLowerArm", flexion: 50, abduction: 0, twist: 0 },
    ],
  };
  const supports: IAutoMovieMotionHumanEntryState["supports"] = [
    { part: "leftFoot", kind: "plant", support: { kind: "ground" } },
    { part: "leftHand", kind: "plant", support: { kind: "ground" } },
    { part: "rightHand", kind: "grip", support: { kind: "ground" } },
    { part: "rightLowerArm", kind: "plant", support: { kind: "ground" } },
  ];
  const bones = (part: IAutoMovieMotionHumanPreparedPart): string[] =>
    (part.tracks.slice(1) as IAutoMovieMotionHumanPreparedJoint[]).map(({ bone }) => bone);
  const parts = (part: IAutoMovieMotionHumanPreparedPart): string[] =>
    part.contacts.map(({ part }) => part);

  test("holds the whole entry when nothing is released", () => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { pose, supports });
    const part: IAutoMovieMotionHumanPreparedPart = prepareEnteredBase(context, { phases });
    assert.deepEqual(bones(part), pose.joints.map(({ bone }) => bone));
    assert.deepEqual(parts(part), supports.map(({ part }) => part));
    assert.equal(part.tracks[0]!.end, 1.5);
  });

  test("always leaves a holding hand's arm, fingers and bearing to custody", () => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { pose, supports, holds: { left: "cup" } });
    const part: IAutoMovieMotionHumanPreparedPart = prepareEnteredBase(context, { phases });
    assert.deepEqual(bones(part), ["leftLowerLeg", "rightLowerArm"]);
    assert.deepEqual(parts(part), ["leftFoot", "rightHand", "rightLowerArm"]);
    assert.equal(humanMotionDrives(part, "left"), false, "custody may carry the held hand");
    assert.equal(humanMotionDrives(part, "right"), true, "the free hand keeps its entry");
  });

  test("releases one arm's bearings but keeps its grips and its joints", () => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { pose, supports });
    const part: IAutoMovieMotionHumanPreparedPart = prepareEnteredBase(context, { phases, releaseArm: "right" });
    assert.deepEqual(bones(part), pose.joints.map(({ bone }) => bone));
    assert.deepEqual(parts(part), ["leftFoot", "leftHand", "rightHand"]);
  });

  test("requires a standing entry when asked", () => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { base: { kind: "kneeling" } });
    const refused: ReturnType<typeof AutoMovieMotionHumanBase.enteredStanding> =
      AutoMovieMotionHumanBase.enteredStanding(context, { phases });
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.axis, "base");
    assert.equal(refused.errors[0]?.value, "kneeling");
    assert.equal(refused.errors[0]?.location?.filmTime, context.offset);
    assert.equal(prepareEnteredBase(context, { phases }).tracks.length > 0, true);
  });

  test("yields to a carrier that owns the base", () => {
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}, { pose, supports, base: { kind: "kneeling" } }),
      carrier: {} as NonNullable<IAutoMovieMotionHumanActionContext["carrier"]>,
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(
      AutoMovieMotionHumanBase.enteredStanding(context, { phases }),
    );
    assert.deepEqual(part.tracks, []);
    assert.deepEqual(part.contacts, []);
  });
});
