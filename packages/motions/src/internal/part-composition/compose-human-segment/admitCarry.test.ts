import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { admitCarry } from "./admitCarry";

let bones: IAutoMovieResolvedBones;
/** The right hand's place in the right forearm's frame, metres. */
let held: IAutoMovieVector3;
beforeAll(async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
  );
  bones = context.body.poseResolution.resolveMap(context.entry.pose);
  const forearm: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex.rightLowerArm]!;
  const hand: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex.rightHand]!;
  held = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(forearm.worldRotation),
    AutoMovieEngineVector3.subtract(hand.worldPosition, forearm.worldPosition),
  );
});

test("admits a hand within a millimetre of its carried place on the frame bone", () => {
  assert.ok(admitCarry("right", { frame: "rightLowerArm", position: held }, bones).success);
  assert.ok(admitCarry(
    "right",
    { frame: "rightLowerArm", position: AutoMovieEngineVector3.add(held, { x: 0.0005, y: 0, z: 0 }) },
    bones,
  ).success);
});

test("refuses a hand farther off on carry, reporting the miss in millimetres", () => {
  const result: ReturnType<typeof admitCarry> = admitCarry(
    "right",
    { frame: "rightLowerArm", position: AutoMovieEngineVector3.add(held, { x: 0, y: 0.002, z: 0 }) },
    bones,
    4.25,
  );
  assert.ok(!result.success);
  const error: IAutoMovieMotionError = result.errors[0]!;
  assert.equal(error.kind, "reach");
  assert.equal(error.axis, "carry");
  assert.equal(error.location?.filmTime, 4.25);
  assert.deepEqual(error.location?.point, bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition);
  const miss: unknown = error.value;
  assert.ok(typeof miss === "number" && Math.abs(miss - 2) < 1e-6, `${miss}`);
  assert.deepEqual(error.feasible, { kind: "range", minimum: 0, maximum: 1, unit: "mm" });
  const other: ReturnType<typeof admitCarry> =
    admitCarry("left", { frame: "rightLowerArm", position: held }, bones);
  assert.ok(!other.success);
  assert.equal(other.errors[0]!.axis, "carry");
});
