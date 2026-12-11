import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanReachTrajectoryArmResult } from "./prepareHumanReachTrajectoryArmResult";

/** The saw's sites in its own frame: the grip at its origin, the head 0.3 m along +Y. */
const SITES: Readonly<Record<string, IAutoMovieVector3>> = {
  grip: { x: 0, y: 0, z: 0 },
  head: { x: 0, y: 0.3, z: 0 },
};

describe("prepareHumanReachTrajectoryArmResult", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const plain: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const hand = body.poseResolution
    .prepareBones(["rightHand"])
    .map(plain.entry.pose)[AutoMovieEngineBoneIndex.rightHand]!;
  // The saw rides the entry right hand's own frame.
  const saw: IAutoMovieRigidTransform = {
    position: hand.worldPosition,
    rotation: hand.worldRotation,
  };
  const base: IAutoMovieMotionHumanActionContext = motionActionContext(
    body,
    {},
    {
      props: [{ subject: "saw", frame: saw, points: {} }],
      holds: { right: "saw" },
    },
  );
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    prop: (id: string): IAutoMovieMotionHumanPropReader => ({
      ...base.prop(id),
      frame: (): IAutoMovieRigidTransform => saw,
      prepareSite: (site: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
        (): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> => ({
        success: true, value: {
        position: AutoMovieEngineVector3.add(
          saw.position,
          AutoMovieEngineQuaternion.rotateVector(saw.rotation, SITES[site]!),
        ),
        rotation: saw.rotation,
        },
      }),
    }),
  };
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 1,
    y: 1,
    z: 0,
  })(40);
  const target: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: { position: { x: -0.2, y: 1.1, z: 0.4 }, rotation: turn },
  };

  /** The arm goal at the entry for the held saw, with or without its line. */
  function goal(effector: IAutoMovieMotionHumanEffectorGoal["effector"]): IAutoMovieHumanLimbGoal {
    return requireMotionValue(prepareHumanReachTrajectoryArmResult(context, {
      side: "right",
      goal: { effector, target, align: "frame" },
      shape: "relaxed",
      opening: 0,
      contact: 0,
      back: 0,
      uses: [],
      variations: [],
    }))(context.entry.posture, 0);
  }

  test("lays a named held line on the target's +Z", () => {
    const lined: IAutoMovieHumanLimbGoal = goal({
      type: "held",
      prop: "saw",
      axis: { from: "grip", to: "head" },
    });
    // The saw rides the hand's frame, so its line in the hand is its own +Y.
    assert.ok(
      vclose(
        AutoMovieEngineQuaternion.rotateVector(lined.rotation!, { x: 0, y: 1, z: 0 }),
        AutoMovieEngineQuaternion.rotateVector(turn, { x: 0, y: 0, z: 1 }),
      ),
    );
  });

  test("holds the whole target frame when no line is named", () => {
    assert.ok(qclose(goal({ type: "held", prop: "saw" }).rotation!, turn));
  });
});
