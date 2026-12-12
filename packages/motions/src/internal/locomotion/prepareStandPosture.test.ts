import { vclose } from "@automovie/config";
import { AutoMovieEnginePhysics } from "@automovie/engine";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieHumanCanonicalBody,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { MOTION_HUMAN_PEOPLE } from "../test/people/MOTION_HUMAN_PEOPLE";
import { prepareStandPosture } from "./prepareStandPosture";

describe("prepareStandPosture", () => {
  test("places an upright relaxed stance over the floor point and translates cleanly with origin and yaw", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const stand = prepareStandPosture(body);

    const origin = stand({ x: 0, y: 0, z: 0 }, 0);
    assert.equal(origin.yaw, 0);
    assert.equal(origin.pitch, 0);
    assert.equal(origin.roll, 0);
    // Standing root lies at the rig origin (near y = 0); hips sit at hipHeight above it.
    assert.ok(Math.abs(origin.root.y) < 0.05);
    assert.deepEqual(origin.joints.leftUpperArm, body.relaxed.leftUpperArm);
    assert.deepEqual(origin.joints.rightUpperArm, body.relaxed.rightUpperArm);
    assert.ok(origin.limbs.leftLeg !== undefined && origin.limbs.rightLeg !== undefined);
    assert.ok(Math.abs(origin.limbs.leftLeg.point.y - body.measure.ankleHeight) <= 1e-12);
    assert.ok(Math.abs(origin.limbs.rightLeg.point.y - body.measure.ankleHeight) <= 1e-12);
    assert.ok(
      Math.abs(origin.limbs.leftLeg.point.x + origin.limbs.rightLeg.point.x) <= 1e-12,
    );

    const displaced = stand({ x: 1.5, y: 0.25, z: -2 }, 0);
    assert.ok(
      vclose(
        displaced.root,
        { x: origin.root.x + 1.5, y: origin.root.y + 0.25, z: origin.root.z - 2 },
        1e-12,
      ),
    );

    // Turning 180 degrees flips the lateral ankle coordinates while preserving height.
    const turned = stand({ x: 0, y: 0, z: 0 }, 180);
    assert.equal(turned.yaw, 180);
    assert.ok(Math.abs(turned.limbs.leftLeg!.point.x + origin.limbs.leftLeg.point.x) <= 1e-12);
    assert.ok(Math.abs(turned.limbs.leftLeg!.point.y - origin.limbs.leftLeg.point.y) <= 1e-12);
  });

  /**
   * A canonical 1.78 m, 76 kg man has both forearms through the spine when
   * hung vertically with the quiet stance's elbow flexion. The resolved
   * stance should show both surfaces on or outside the spine.
   *
   * @evidence contracts/development/testing.md#independent-expectations Reads signed distances between the actual forearm and spine solids in the resolved standing pose and in the same pose with vertical upper arms.
   */
  test("keeps both relaxed forearms outside the spine", () => {
    const canonical: IAutoMovieHumanCanonicalBody.IBody =
      AutoMovieHumanCanonicalBody.prepare(
        {
          ...MOTION_HUMAN_PEOPLE["m-average"].params,
          body: { anatomy: { sex: "male", stature: 1780 } },
        },
        { id: "relaxed-standing-1.78m", mass: 76 },
      );
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      canonical.skeleton,
      canonical.profile,
      canonical.anthropometry,
    );
    const standing: IAutoMovieMotionHumanPosture =
      prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0);
    const resolve: ReturnType<typeof prepareResolveHumanPosture> =
      prepareResolveHumanPosture(body);
    const bones: ReturnType<typeof preparePoseBones> =
      preparePoseBones(body, ["leftLowerArm", "rightLowerArm", "spine"]);
    const colliders: ReturnType<typeof prepareHumanColliderPlacement> =
      prepareHumanColliderPlacement(body);
    const straight: IAutoMovieMotionHumanPosture = {
      ...standing,
      joints: {
        ...standing.joints,
        leftUpperArm: [0, 0, 0] as const,
        rightUpperArm: [0, 0, 0] as const,
      },
    };
    const vertical: ReturnType<typeof colliders> = colliders(bones(resolve(straight).pose));
    const display: ReturnType<typeof colliders> = colliders(bones(resolve(standing).pose));

    for (const arm of ["leftLowerArm", "rightLowerArm"] as const) {
      assert.ok(gap(vertical, arm) < 0, `${arm} must penetrate with vertical arms`);
      assert.ok(gap(display, arm) >= 0, `${arm} must hang clear of the spine`);
    }

    const constrained: IAutoMovieSkeleton = {
      ...canonical.skeleton,
      bones: canonical.skeleton.bones.map((bone) => bone.bone === "rightUpperArm"
        ? {
          ...bone,
          constraint: {
            flexion: { min: -60, max: 180 },
            abduction: { min: 0, max: 0 },
            twist: { min: -90, max: 90 },
          },
        }
        : bone,
      ),
    };
    assert.throws(
      () => AutoMovieMotionHumanBody.create(constrained, canonical.profile, canonical.anthropometry),
      /cannot clear the body in the shoulders' hanging ranges/,
    );

    function gap(
      placed: ReturnType<typeof colliders>,
      bone: "leftLowerArm" | "rightLowerArm",
    ): number {
      const arm: ReturnType<typeof colliders>[number] =
        placed.find((segment): boolean => segment.bone === bone)!;
      const spine: ReturnType<typeof colliders>[number] =
        placed.find((segment): boolean => segment.bone === "spine")!;
      return Math.min(...arm.shapes.flatMap((a: IAutoMoviePhysicalShape): number[] =>
        spine.shapes.map((b: IAutoMoviePhysicalShape): number =>
          AutoMovieEnginePhysics.prepareShapePairContact(a, b)(arm.pose, spine.pose).distance,
        ),
      ));
    }
  });
});
