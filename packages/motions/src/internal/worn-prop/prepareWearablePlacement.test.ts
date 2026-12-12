import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { testAffordance } from "../test/motions/testAffordance";
import { motionActionContext } from "../test/motions/motionActionContext";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { UP } from "../reference-frames/UP";
import { prepareWearablePlacement } from "./prepareWearablePlacement";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IPreparedWearablePlacement } from "./prepare-wearable-placement/IPreparedWearablePlacement";

const HALF: number = Math.SQRT1_2;
// A cap's socket under its crown, its +Y the cap's own; a badge's socket
// behind its face, its +Y the badge's +Z.
const CAP: IAutoMovieAffordance = testAffordance("wear", "socket", { x: 0, y: 0.03, z: 0.01 });
const BADGE: IAutoMovieAffordance = testAffordance(
  "wear",
  "socket",
  { x: 0.01, y: -0.02, z: 0.004 },
  { x: HALF, y: 0, z: 0, w: HALF },
);

function wearable(...affordances: IAutoMovieAffordance[]): IAutoMovieMotionHumanProp {
  return { subject: "piece", frame: ORIGIN, points: {}, affordances };
}

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    AutoMovieEngineVector3.distance(actual, expected) < 1e-9,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

describe("prepareWearablePlacement", () => {
  test("lays the wear socket on the region's point along its inward normal", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const posture: IAutoMovieMotionHumanPosture = motionActionContext(body, {}, { yaw: 30 }).entry.posture;
    for (const [region, wear] of [
      ["crown", CAP],
      ["chestLeft", BADGE],
    ] as const satisfies readonly (readonly [AutoMovieHumanoidRegion, IAutoMovieAffordance])[]) {
      const { align, place, trunk }: IPreparedWearablePlacement =
        requireMotionValue(prepareWearablePlacement(body, wearable(wear), region));
      const at: ReturnType<typeof trunk> = trunk(posture);
      const into: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP);
      for (const turn of [0, 70]) {
        const frame: IAutoMovieRigidTransform = place(at, align(at, posture.yaw), turn);
        near(
          AutoMovieEngineVector3.add(
            frame.position,
            AutoMovieEngineQuaternion.rotateVector(frame.rotation, wear.frame.translation),
          ),
          at.point,
        );
        near(
          AutoMovieEngineQuaternion.rotateVector(frame.rotation, into),
          AutoMovieEngineVector3.scale(at.normal, -1),
        );
      }
    }
  });

  test("refuses a wearable without a wear socket before reading the body", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const result: ReturnType<typeof prepareWearablePlacement> = prepareWearablePlacement(
      body, wearable(testAffordance("hold", "handle", CAP.frame.translation)), "crown",
    );
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 1);
    const [error]: typeof result.errors = result.errors;
    assert.ok(error !== undefined);
    assert.equal(error.kind, "affordance");
    assert.equal(error.axis, "prop");
    assert.equal(error.value, "piece");
  });
});
