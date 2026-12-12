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
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { HumanReachTrajectoryRead } from "./HumanReachTrajectoryRead";
import { observeHumanReach } from "./observeHumanReach";
import { prepareHumanReachTrajectoryArmResult } from "./prepareHumanReachTrajectoryArmResult";

/** The saw's sites in its own frame: the grip at its origin, the head 0.3 m along +Y. */
const SITES: Readonly<Record<string, IAutoMovieVector3>> = {
  grip: { x: 0, y: 0, z: 0 },
  head: { x: 0, y: 0.3, z: 0 },
};

describe("prepareHumanReachTrajectoryArmResult", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const plain: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const hand: IAutoMovieResolvedBone = body.poseResolution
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

  test("a level elbow refuses an unreachable wrist at the observed film time", (): void => {
    for (const type of ["level", "forearmLevel"] as const) {
      const read: HumanReachTrajectoryRead = requireMotionValue(prepareHumanReachTrajectoryArmResult(
        { ...plain, offset: 2 },
        {
          side: "right",
          goal: {
            effector: { type: "hand", side: "right" },
            target: { type: "world", transform: { position: { x: 5, y: 1, z: 0 }, rotation: turn } },
          },
          bend: { type },
          shape: "relaxed",
          opening: 0,
          contact: 0.5,
          back: 0,
          uses: [],
          variations: [],
        },
      ));
      const result: ReturnType<NonNullable<HumanReachTrajectoryRead["observe"]>> =
        observeHumanReach(read, plain.entry.posture, 0.5);
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.axis, "elbow");
      assert.equal(result.errors[0]?.location?.subject, plain.subject);
      assert.equal(result.errors[0]?.location?.filmTime, 2.5);
    }
  });

  test("a broken wearable reader cannot masquerade as an unworn glove", (): void => {
    const damage: Error = new Error("the glove binding table is corrupt");
    const damaged: IAutoMovieMotionHumanActionContext = {
      ...plain,
      prop(): never {
        throw damage;
      },
    };
    function prepare(source: IAutoMovieMotionHumanActionContext): ReturnType<typeof prepareHumanReachTrajectoryArmResult> {
      return prepareHumanReachTrajectoryArmResult(source, {
        side: "right",
        goal: { effector: { type: "worn", prop: "glove" }, target },
        shape: "relaxed",
        opening: 0,
        contact: 0,
        back: 0,
        uses: [],
        variations: [],
      });
    }
    const missing: ReturnType<typeof prepare> = prepare(plain);
    assert.equal(missing.success, false);
    assert.equal(missing.errors[0]!.path, "goal.effector.prop");
    assert.throws(
      (): ReturnType<typeof prepare> => prepare(damaged),
      (error: unknown): boolean => error === damage,
    );
  });

  test("lays a named held line on the target's +Z", (): void => {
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

  test("holds the whole target frame when no line is named", (): void => {
    assert.ok(qclose(goal({ type: "held", prop: "saw" }).rotation!, turn));
  });
});
