import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareLedgeFixtureGrips } from "../test/motions/prepareLedgeFixtureGrips";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { ascend } from "./ascend";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

function worldFrame(position: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
  return { type: "world", transform: { position, rotation: IDENTITY } };
}

const PRESS: IAutoMovieMotionHumanExerciseKey.IKey = {
  pitch: 30,
  roll: 0,
  yaw: 0,
  lift: 0,
  joints: {
    leftUpperArm: [10, 15, 0],
    rightUpperArm: [10, 15, 0],
    leftLowerArm: [35, 0, 0],
    rightLowerArm: [35, 0, 0],
  },
};

const CROUCH: IAutoMovieMotionHumanExerciseKey.IKey = {
  ...PRESS,
  joints: {
    ...PRESS.joints,
    leftUpperLeg: [90, 8, 0],
    rightUpperLeg: [90, 8, 0],
    leftLowerLeg: [100, 0, 0],
    rightLowerLeg: [100, 0, 0],
  },
};

describe("ledge ascend", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const initial = motionActionContext(body, {});
  const placed = motionActionContext(
    body,
    {},
    {
      base: { kind: "hanging" },
      supports: [
        { part: "leftHand", kind: "grip", support: { kind: "ground", height: 1.9 } },
        { part: "rightHand", kind: "grip", support: { kind: "ground", height: 1.9 } },
      ],
      posture: {
        ...initial.entry.posture,
        root: { x: 0, y: 0.1, z: 0 },
        joints: {
          leftUpperArm: [155, 5, 0],
          rightUpperArm: [155, 5, 0],
          leftLowerArm: [35, 0, 0],
          rightLowerArm: [35, 0, 0],
        },
        limbs: {},
      },
    },
  );
  const hangEntry: IAutoMovieMotionHumanActionContext = {
    ...placed,
    entry: {
      ...placed.entry,
      feet: {
        left: { ...placed.entry.feet.left, planted: false },
        right: { ...placed.entry.feet.right, planted: false },
      },
    },
  };
  const params = {
    grips: prepareLedgeFixtureGrips(body, hangEntry.entry.pose)(),
    feet: {
      left: worldFrame({ x: 0.14, y: 1.9, z: 0.34 }),
      right: worldFrame({ x: -0.14, y: 1.9, z: 0.34 }),
    },
    lead: "left" as const,
    pull: 0.4,
    step: 0.35,
    follow: 0.35,
    transfer: 0.25,
    settle: 0.3,
    pressPose: PRESS,
    stepPose: CROUCH,
    transferPose: CROUCH,
    finishPose: CROUCH,
  };

  test("authors pressed, leadFootDown, bothFeetDown, and handsFree instants with the requested ending base", (): void => {
    const crouched: IAutoMovieMotionHumanPrepared = requireMotionValue(ascend({ ...hangEntry, params }, "mantle", "crouched"));
    assert.ok(nclose(crouched.end, 1.65, 1e-12));
    assert.equal(crouched.family, "mantle");
    assert.equal(crouched.decisive, "bothFeetDown");
    assert.deepEqual(crouched.ends, { kind: "crouched" });

    const timeOf = (name: string): number | undefined =>
      crouched.events.find((e: IAutoMovieMotionEvent): boolean => e.name === name)?.time;
    assert.ok(nclose(timeOf("pressed")!, 0.4, 1e-12));
    assert.ok(nclose(timeOf("leadFootDown")!, 0.75, 1e-12));
    assert.ok(nclose(timeOf("bothFeetDown")!, 1.1, 1e-12));
    assert.ok(nclose(timeOf("handsFree")!, 1.35, 1e-12));
    assert.equal(crouched.contacts.length, 4);

    const refused: ReturnType<typeof ascend> = ascend(motionActionContext(body, params), "climbUp", "standing");
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.equal(refused.errors.length, 1);
    const finding: IAutoMovieMotionError = refused.errors[0]!;
    assert.deepEqual([finding.kind, finding.path, finding.value, finding.feasible], [
      "base", "base", "standing", { kind: "alternatives", values: ["hanging"] },
    ]);
  });
});
