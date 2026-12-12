import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionHumanPosture, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareFoldHumanReach } from "./prepareFoldHumanReach";

const identity = { x: 0, y: 0, z: 0, w: 1 };

describe("prepareFoldHumanReach", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {});
  const contactAt = { x: -0.22, y: 1.18, z: 0.32 };
  const frame = (): IAutoMovieRigidTransform => ({
    position: contactAt,
    rotation: identity,
  });
  const toward = () => ({ x: -0.45, y: 0.95, z: 0.1 });

  test("places an elbow goal directly on the contact at maximum flexion and backs off a forearm goal by share * forearm", () => {
    const target = { type: "world" as const, transform: frame() };
    const elbowFold = prepareFoldHumanReach(
      context,
      {
        side: "right",
        goal: { effector: { type: "elbow", side: "right" }, target },
        shape: "fist",
        opening: 0,
        contact: 0.5,
        back: 0,
        uses: [],
        variations: [],
      },
      "arm",
      0,
      frame,
      toward,
    );
    assert.equal(elbowFold.uses.length, 0);
    const elbowGoal = elbowFold.read(context.entry.posture, 0.5);
    assert.equal(elbowGoal.elbow, "placed");
    assert.ok(vclose(elbowGoal.bend, contactAt, 1e-12));
    assert.ok(
      nclose(
        AutoMovieEngineVector3.distance(elbowGoal.point, elbowGoal.bend),
        body.measure.forearm,
        1e-12,
      ),
    );

    const forearmFold = prepareFoldHumanReach(
      context,
      {
        side: "right",
        goal: { effector: { type: "forearm", side: "right", at: 0.4 }, target },
        shape: "flat",
        opening: 0,
        contact: 0.5,
        back: 0,
        uses: [],
        variations: [],
      },
      "arm",
      0.4,
      frame,
      toward,
    );
    assert.equal(forearmFold.uses.length, 1);
    assert.equal(forearmFold.uses[0]!.key, "reach.margin");
    const forearmGoal = forearmFold.read(context.entry.posture, 0.5);
    assert.equal(forearmGoal.elbow, undefined);
    assert.ok(
      nclose(
        AutoMovieEngineVector3.distance(contactAt, forearmGoal.bend),
        0.4 * body.measure.forearm,
        1e-12,
      ),
    );
    assert.ok(
      nclose(
        AutoMovieEngineVector3.distance(forearmGoal.point, forearmGoal.bend),
        body.measure.forearm,
        1e-12,
      ),
    );
  });

  test("hangs a raised knee goal's shank at a stated fold below the thigh and reads no margin for a folded shin goal", () => {
    const hip: IAutoMovieVector3 = requireMotionValue(prepareHumanFrame(context, { type: "link", link: "rightUpperLeg" })(
      (): IAutoMovieMotionHumanPosture => context.entry.posture,
    ).at(0.5)).position;
    // The knee a thigh ahead of the hip, level with it, as a check raises it.
    const kneeAt = { ...hip, z: hip.z + body.measure.thigh };
    const kneeFrame = (): IAutoMovieRigidTransform => ({
      position: kneeAt,
      rotation: identity,
    });
    const target = { type: "world" as const, transform: kneeFrame() };
    function kneeGoal(fold?: number) {
      return prepareFoldHumanReach(
        context,
        {
          side: "right",
          goal: { effector: { type: "knee", side: "right" }, target },
          ...(fold === undefined ? {} : { fold }),
          shape: "relaxed",
          opening: 0,
          contact: 0.5,
          back: 0,
          uses: [],
          variations: [],
        },
        "leg",
        0,
        kneeFrame,
        undefined,
      );
    }
    const knee = kneeGoal(90);
    assert.equal(knee.uses.length, 0);
    const goal = knee.read(context.entry.posture, 0.5);
    assert.equal(goal.bendPlaced, true);
    assert.ok(vclose(goal.bend, kneeAt, 1e-12));
    // A level thigh's back faces down: the right angle hangs the shank plumb.
    assert.ok(
      vclose(
        AutoMovieEngineVector3.subtract(goal.point, goal.bend),
        { x: 0, y: -body.measure.shank, z: 0 },
        1e-12,
      ),
      "the shank hangs plumb below the level thigh",
    );
    // The range end folds the shank back under the thigh, toward the buttock.
    const flexion: number =
      AutoMovieMotionHumanLimits.of(context).joints.rightLowerLeg!.flexion!.maximum;
    const folded = kneeGoal().read(context.entry.posture, 0.5);
    const radians: number = (flexion * Math.PI) / 180;
    assert.ok(
      vclose(
        AutoMovieEngineVector3.subtract(folded.point, folded.bend),
        {
          x: 0,
          y: -Math.sin(radians) * body.measure.shank,
          z: Math.cos(radians) * body.measure.shank,
        },
        1e-12,
      ),
      "the full fold tucks the heel under the thigh",
    );

    const shin = prepareFoldHumanReach(
      context,
      {
        side: "right",
        goal: { effector: { type: "shin", side: "right", at: 0.5 }, target },
        fold: 90,
        shape: "relaxed",
        opening: 0,
        contact: 0.5,
        back: 0,
        uses: [],
        variations: [],
      },
      "leg",
      0.5,
      kneeFrame,
      undefined,
    );
    assert.equal(shin.uses.length, 0, "a stated fold reads no reach margin");
  });
});
