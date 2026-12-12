import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { testAffordance } from "../test/motions/testAffordance";
import { prepareHumanRegripTwist } from "./prepareHumanRegripTwist";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const IDENTITY: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

describe("prepareHumanRegripTwist", () => {
  test("orbits the hand rigidly around the prop site +X line and keeps the world pivot invariant at goal.contact", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const pivotWorld: IAutoMovieVector3 = { x: -0.2, y: 0.95, z: 0.35 };
    const screwdriver: IAutoMovieMotionHumanProp = {
      subject: "driver",
      frame: { position: pivotWorld, rotation: IDENTITY.rotation },
      points: {
        shaft: { point: { x: 0, y: 0, z: 0 }, normal: { x: 1, y: 0, z: 0 } },
      },
      affordances: [testAffordance("shaft", "handle", { x: 0, y: 0, z: 0 })],
    };
    const base = motionActionContext(body, {});
    const context = motionActionContext(
      body,
      {},
      {
        holds: { right: "driver" },
        props: [screwdriver],
        posture: {
          ...base.entry.posture,
          limbs: {
            rightArm: {
              point: { x: 0, y: 0, z: 0 },
              bend: { x: -0.25, y: 0.7, z: 0.1 },
              elbow: "placed",
              on: "chest",
              clearanceOn: { clear: [], rests: [] },
            },
          },
        },
      },
    );

    const twist: (ratio: number) => IAutoMovieHumanLimbGoal = requireMotionValue(
      prepareHumanRegripTwist(context, "right", "driver", "shaft", 180),
    );
    const atStart: IAutoMovieHumanLimbGoal = twist(0);
    const atHalf: IAutoMovieHumanLimbGoal = twist(0.5);
    const atEnd: IAutoMovieHumanLimbGoal = twist(1);

    assert.equal(atStart.elbow, undefined);
    assert.equal(atStart.reference, undefined);
    assert.equal(atStart.on, undefined);
    assert.equal(atStart.clearanceOn, undefined);
    assert.deepEqual(atStart.bend, { x: -0.25, y: 0.7, z: 0.1 });

    // Minimum-jerk midpoint (u = 0.5) gives shape = 0.5 -> +90 deg right-handed turn around +X.
    const orbit0: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      atStart.point,
      pivotWorld,
    );
    const expectedHalfPoint: IAutoMovieVector3 = {
      x: pivotWorld.x + orbit0.x,
      y: pivotWorld.y - orbit0.z,
      z: pivotWorld.z + orbit0.y,
    };
    const expectedEndPoint: IAutoMovieVector3 = {
      x: pivotWorld.x + orbit0.x,
      y: pivotWorld.y - orbit0.y,
      z: pivotWorld.z - orbit0.z,
    };
    assert.ok(
      AutoMovieEngineVector3.distance(atHalf.point, expectedHalfPoint) <= 1e-12,
    );
    assert.ok(
      AutoMovieEngineVector3.distance(atEnd.point, expectedEndPoint) <= 1e-12,
    );

    // For every progress ratio, point + rotation * contact must reconstruct pivotWorld.
    for (const ratio of [0, 0.25, 0.5, 0.75, 1]) {
      const sample: IAutoMovieHumanLimbGoal = twist(ratio);
      assert.ok(sample.contact !== undefined && sample.rotation !== undefined);
      const reconstructed: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        sample.point,
        AutoMovieEngineQuaternion.rotateVector(sample.rotation, sample.contact),
      );
      assert.ok(
        AutoMovieEngineVector3.distance(reconstructed, pivotWorld) <= 1e-12,
      );
    }

    const missing: ReturnType<typeof prepareHumanRegripTwist> =
      prepareHumanRegripTwist(context, "right", "driver", "missingSite", 90);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]!.kind, "affordance");
    assert.equal(missing.errors[0]!.value, "missingSite");
    assert.equal(missing.errors[0]!.location?.filmTime, context.offset);
  });
});
