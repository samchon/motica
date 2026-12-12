import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanColliderPlacementPlace } from "../collider-placement/prepareHumanColliderPlacementPlace";
import type { IWardrobeFootMaterialWitness } from "./IWardrobeFootMaterialWitness";
import { wardrobeFootMaterial } from "./wardrobeFootMaterial";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

describe("wardrobeFootMaterial (#4671)", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    body,
    {},
  );
  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(
    context.entry.pose,
  );
  const leftLeg: IAutoMovieMotionHumanColliders.ISegment =
    body.colliders.segments.find(
      (segment: IAutoMovieMotionHumanColliders.ISegment): boolean =>
        segment.bone === "leftLowerLeg",
    )!;
  const rightLeg: IAutoMovieMotionHumanColliders.ISegment =
    body.colliders.segments.find(
      (segment: IAutoMovieMotionHumanColliders.ISegment): boolean =>
        segment.bone === "rightLowerLeg",
    )!;
  const placed: ReturnType<ReturnType<typeof prepareHumanColliderPlacementPlace>> =
    prepareHumanColliderPlacementPlace([leftLeg, rightLeg])(bones);
  const leftPose: IAutoMovieRigidTransform = placed[0]!.pose;
  const rightPose: IAutoMovieRigidTransform = placed[1]!.pose;
  const leftShape: IAutoMovieMotionHumanColliders.ISegment["shapes"][number] =
    leftLeg.shapes[0]!;
  const leftRadius: number =
    leftShape.kind === "capsule" || leftShape.kind === "sphere"
      ? leftShape.radius
      : 0.05;
  const leftCenter: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
    leftPose,
  )(leftShape.transform.position);
  const rightCenter: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
    rightPose,
  )(rightLeg.shapes[0]!.transform.position);

  const half: number = 0.04;
  const sole: IAutoMoviePhysicalShapeBox = {
    id: "sole",
    kind: "box",
    material: "leather",
    transform: { position: ZERO, rotation: IDENTITY },
    halfExtents: { x: half, y: half, z: half },
  };
  const shoe: IAutoMovieMotionHumanProp = {
    subject: "shoe",
    frame: { position: ZERO, rotation: IDENTITY },
    points: {},
    shapes: [sole],
  };

  // Place the shoe box 10 mm inside the left shin along +Z, clear of the right shin.
  const entryOverlap: number = 0.01;
  const entryShoe: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.add(leftCenter, {
      x: 0,
      y: 0,
      z: leftRadius + half - entryOverlap,
    }),
    rotation: IDENTITY,
  };
  const deeperShoe: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.add(leftCenter, {
      x: 0,
      y: 0,
      z: leftRadius + half - entryOverlap - 0.005,
    }),
    rotation: IDENTITY,
  };
  const rightHitShoe: IAutoMovieRigidTransform = {
    position: { ...rightCenter },
    rotation: IDENTITY,
  };
  const clearShoe: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0.5, z: 1.5 },
    rotation: IDENTITY,
  };

  test("preserves an inherited entry overlap as that pair's baseline while refusing deeper contact and initially clear pairs", () => {
    const strict: ReturnType<typeof wardrobeFootMaterial> = wardrobeFootMaterial(
      context,
      "left",
      "right",
      shoe,
    );
    const strictAtEntry: IWardrobeFootMaterialWitness | undefined = strict(
      bones,
      entryShoe,
    );
    assert.ok(strictAtEntry !== undefined);
    assert.ok(strictAtEntry.parts.startsWith("leftLowerLeg/"));
    assert.ok(strictAtEntry.parts.endsWith("shoe/sole"));
    assert.ok(-strictAtEntry.gap > AutoMovieEngineFilmTolerance.RIGID);

    const baselined: ReturnType<typeof wardrobeFootMaterial> =
      wardrobeFootMaterial(context, "left", "right", shoe, entryShoe);

    // Exact entry state is admitted without refusing t = 0.
    assert.equal(baselined(bones, entryShoe), undefined);
    assert.equal(baselined(bones, clearShoe), undefined);

    // Pushing 5 mm deeper into the entered overlap still refuses.
    const deeper: IWardrobeFootMaterialWitness | undefined = baselined(
      bones,
      deeperShoe,
    );
    assert.ok(deeper !== undefined);
    assert.ok(deeper.parts.startsWith("leftLowerLeg/"));
    assert.ok(deeper.parts.endsWith("shoe/sole"));
    assert.ok(deeper.excess >= 0.004 && deeper.excess <= 0.006);

    // An initially clear pair (rightLowerLeg vs shoe/sole) retains strict RIGID tolerance.
    const rightHit: IWardrobeFootMaterialWitness | undefined = baselined(
      bones,
      rightHitShoe,
    );
    assert.ok(rightHit !== undefined);
    assert.ok(rightHit.parts.startsWith("rightLowerLeg/"));
    assert.ok(rightHit.parts.endsWith("shoe/sole"));
    assert.ok(rightHit.excess > 0.01);

    // Forward, reverse, and interleaved reads stay bit-exact.
    assert.deepStrictEqual(baselined(bones, deeperShoe), deeper);
    assert.deepStrictEqual(baselined(bones, rightHitShoe), rightHit);
    assert.equal(baselined(bones, entryShoe), undefined);
  });

  test("limits a shoe's grasp exemption to the carrying hand and decays it after release", () => {
    const palm = body.colliders.segments.find(({ bone }) => bone === "leftHand")!;
    const [placedPalm] = prepareHumanColliderPlacementPlace([palm])(bones);
    const onPalm: IAutoMovieRigidTransform = {
      position: AutoMovieEngineRigidTransform.preparePoint(placedPalm!.pose)(
        palm.shapes[0]!.transform.position,
      ),
      rotation: IDENTITY,
    };
    const small: IAutoMovieMotionHumanProp = {
      ...shoe,
      shapes: [{ ...sole, halfExtents: { x: 0.005, y: 0.005, z: 0.005 } }],
    };
    const read = wardrobeFootMaterial(context, "left", "right", small, clearShoe);
    assert.match(read(bones, onPalm)!.parts, /^leftHand\//);
    assert.equal(read(bones, onPalm, true), undefined);
    const release = read.prepareRelease(bones, onPalm);
    assert.equal(release(bones, onPalm, 0), undefined);
    assert.match(release(bones, onPalm, 1)!.parts, /^leftHand\//);
    assert.match(read(bones, rightHitShoe, true)!.parts, /rightLowerLeg/);

    const chair: IAutoMovieMotionHumanColliders.IExternal = {
      subject: "chair", part: "seat", pose: rightHitShoe, shapes: [sole], rigid: true,
    };
    const withChair = wardrobeFootMaterial(context, "left", "right", small, undefined, chair);
    assert.match(withChair(bones)!.parts, /rightLowerLeg.+chair/);
    assert.match(withChair(bones, onPalm, true)!.parts, /rightLowerLeg.+chair/);
  });
});
