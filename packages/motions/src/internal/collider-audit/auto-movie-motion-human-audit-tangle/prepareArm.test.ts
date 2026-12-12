import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanAuditTangle,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { AutoMovieMotionHumanVerdicts } from "../../../audit/AutoMovieMotionHumanVerdicts";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanColliderPlacement } from "../../collider-placement/prepareHumanColliderPlacement";
import { prepareStandPosture } from "../../locomotion/prepareStandPosture";
import { prepareArm } from "./prepareArm";

/** The left forearm and the hand with its fingers, which move as one. */
const FOREARM: RegExp = /^left(LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/;

describe("prepareArm", () => {
  let body: IAutoMovieMotionHumanBody;
  let still: IAutoMovieResolvedBones;
  let tangled: IAutoMovieResolvedBones;
  beforeAll(async () => {
    body = await humanFixtureBody("m-average");
    still = preparePoseBones(body)(
      prepareResolveHumanPosture(body)(prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0)).pose,
    );
    // The left wrist carried to the chest's joint, inside the trunk.
    const by: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      still[AutoMovieEngineBoneIndex.chest]!.worldPosition,
      still[AutoMovieEngineBoneIndex.leftHand]!.worldPosition,
    );
    tangled = still.map((bone) =>
      bone !== undefined && FOREARM.test(bone.bone)
        ? { ...bone, worldPosition: AutoMovieEngineVector3.add(bone.worldPosition, by) }
        : bone,
    );
  });

  test("scores each arm 0 in the quiet stance", () => {
    assert.deepEqual(
      [prepareArm(body, "left")(still), prepareArm(body, "right")(still)],
      [0, 0],
    );
  });

  test("scores only the arm whose wrist lies inside the trunk", () => {
    assert.ok(prepareArm(body, "left")(tangled) > 0);
    assert.equal(prepareArm(body, "right")(tangled), 0);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Names the pose whose wrist enters the trunk and the untouched control.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the public pointwise inspection for an altered pose and an independent standing pose.
   * @evidence contracts/development/testing.md#independent-expectations The left forearm and hand are translated by the exact displacement from the wrist to the chest. That makes the two parts share volume.
   */
  test("reads the moved forearm's overlap at a single pose", () => {
    const read: ReturnType<typeof AutoMovieMotionHumanVerdicts.prepareTangle> =
      AutoMovieMotionHumanVerdicts.prepareTangle(body);
    const pairs: IAutoMovieMotionHumanAuditTangle.IPair[] = read(tangled);
    function crossesChest({ a, b }: IAutoMovieMotionHumanAuditTangle.IPair): boolean {
      return (a === "chest" && FOREARM.test(b)) ||
        (b === "chest" && FOREARM.test(a));
    }
    assert.ok(pairs.some(crossesChest));
    assert.ok(!read(still).some(crossesChest));
    assert.deepEqual(read(tangled), pairs);
  });

  test("reads a supplied placement as its own and an allowance past the depth as clear", () => {
    const left = prepareArm(body, "left");
    const worst: number = left(tangled);
    assert.equal(left(tangled, prepareHumanColliderPlacement(body)(tangled)), worst);
    assert.equal(
      prepareArm(body, "left", { segments: ["leftLowerArm", "leftHand"], obstacles: [], allowance: 0 })(tangled),
      0,
    );
    assert.equal(prepareArm(body, "left", undefined)(tangled), worst);
  });

  test("stops at the first score the decision exceeds, never past the maximum", () => {
    const left = prepareArm(body, "left");
    const worst: number = left(tangled);
    const asked: number[] = [];
    const first: number = left(tangled, undefined, (degrees: number): boolean => {
      asked.push(degrees);
      return degrees > 0;
    });
    assert.equal(asked.length, 1);
    assert.ok(0 < first && first <= worst);
    // A decision never exceeded reads every pair and returns the maximum.
    assert.equal(left(tangled, undefined, (): boolean => false), worst);
  });
});
