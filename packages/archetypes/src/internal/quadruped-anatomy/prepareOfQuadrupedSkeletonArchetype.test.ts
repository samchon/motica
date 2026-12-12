import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineKinematics, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAngleRange, IAutoMovieArticulatedRig, IAutoMovieJointConstraint } from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { readEquineJointLimits } from "../equine-body-placement/readEquineJointLimits";
import { prepareQuadrupedFrames } from "../quadruped-placement/prepareQuadrupedFrames";
import { QUADRUPED_SKELETON_BONES } from "./QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_PARENTS } from "./QUADRUPED_SKELETON_PARENTS";
import { prepareOfQuadrupedSkeletonArchetype } from "./prepareOfQuadrupedSkeletonArchetype";
import { prepareQuadrupedRigOrder } from "./prepareQuadrupedRigOrder";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Bone = AutoMovieArchetypeQuadrupedBody.Bone;
type Vector = { x: number; y: number; z: number };

// The dm_control dog's left limb segments at its zero pose, read from `dm_control/suite/dog.xml`: each child body's
// position in its parent (x forward, y left, z up, metres), or the sole and palm sites.
const DOG = {
  femur: { x: -0.023037, y: 0.0311, z: -0.16702 },
  tibia: { x: -0.17914, y: -0.0056423, z: -0.13824 },
  metatarsus: { x: -0.015043, y: 0.0081311, z: -0.11993 },
  toe: { x: 0.026, y: 0, z: -0.033 },
  humerus: { x: -0.05, y: 0.015, z: -0.145 },
  radius: { x: 0.003, y: -0.015, z: -0.19 },
  metacarpus: { x: 0.02, y: 0, z: -0.06 },
  finger: { x: 0.02, y: 0, z: -0.024 },
} as const;

/** A dog segment's sagittal angle from straight down, degrees, positive toward the back. */
function pitch(v: Vector): number {
  return (Math.atan2(-v.x, -v.z) * 180) / Math.PI;
}

/** A model direction's sagittal angle from straight down, degrees, positive toward the back (+Z is forward). */
function sagittal(v: Vector): number {
  return (Math.atan2(-v.z, -v.y) * 180) / Math.PI;
}

/** A bar's direction at rest, from its joint to its far end. */
function along(frames: readonly ({ rotation: { x: number; y: number; z: number; w: number } } | undefined)[], bone: Bone): Vector {
  return AutoMovieEngineQuaternion.rotateVector(frames[QUADRUPED_SKELETON_BONES.indexOf(bone)]!.rotation, { x: 0, y: 1, z: 0 });
}

/** The sagittal angle a bar turns from its parent's at rest. */
function rest(frames: Parameters<typeof along>[0], bone: Bone): number {
  return sagittal(along(frames, bone)) - sagittal(along(frames, QUADRUPED_SKELETON_PARENTS[bone]!));
}

function constraint(rig: IAutoMovieArticulatedRig<Bone>, bone: Bone): IAutoMovieJointConstraint {
  const joint = rig.bones.find((each) => each.bone === bone)?.joint;
  assert.ok(joint?.type === "spherical" && joint.limit.type === "clinical", `${bone} has a clinical limit`);
  if (joint?.type !== "spherical" || joint.limit.type !== "clinical") throw new Error(bone);
  return joint.limit.constraint;
}

function range(value: IAutoMovieAngleRange | null): readonly [number, number] {
  assert.ok(value !== null);
  return [value.min, value.max];
}

/** Asserts a joint range's ends within a nanodegree of the expected ones. */
function near(value: IAutoMovieAngleRange | null, expected: readonly [number, number], label: string): void {
  const [min, max] = range(value);
  assert.ok(Math.abs(min - expected[0]) <= 1e-9 && Math.abs(max - expected[1]) <= 1e-9, `${label} [${min}, ${max}]`);
}

describe("prepareOfQuadrupedSkeletonArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 19));
  const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ mass: 22 }, 19));

  test("reads the full quadruped hierarchy and reconstructs neutral world joint positions via FK", (): void => {
    const readRig = prepareOfQuadrupedSkeletonArchetype(horse);
    const rig = readRig(horse);
    const laid = QUADRUPED_SKELETON_BONES.filter((bone) => horse.parts.some((part) => part.id === bone));

    assert.equal(rig.id, `${horse.id}/quadruped`);
    assert.equal(rig.bones.length, laid.length);
    const parents = new Map(rig.bones.map((bone) => [bone.bone, bone.parent]));
    assert.equal(parents.get("trunk"), null);
    assert.equal(parents.get("hindquarters"), "trunk");
    assert.equal(parents.get("neck"), "trunk");
    assert.equal(parents.get("head"), "neck");
    assert.equal(parents.get("tail"), "hindquarters");
    assert.equal(parents.get("leftForeScapula"), "trunk");
    assert.equal(parents.get("leftForeHumerus"), "leftForeScapula");
    assert.equal(parents.get("leftHindFemur"), "hindquarters");
    assert.equal(parents.get("tailMiddle"), "tail");
    assert.equal(parents.get("tailTip"), "tailMiddle");

    // Forward kinematics at rest must recover the same bone positions on a second read.
    const reader = AutoMovieEngineKinematics.prepareArticulatedRig(rig);
    const frames = reader.demand().read();
    const again = AutoMovieEngineKinematics.prepareArticulatedRig(readRig(horse)).demand().read();
    // Translated to the skeleton's places, the reader's rest frames are the model's own bone frames.
    const model = prepareQuadrupedFrames(horse, QUADRUPED_SKELETON_BONES)(horse);
    const placed = prepareQuadrupedRigOrder(reader.bones).skeleton(frames);
    QUADRUPED_SKELETON_BONES.forEach((bone, index: number): void => {
      const read = placed[index];
      const built = model[index];
      assert.equal(read === undefined, built === undefined, bone);
      if (read !== undefined && built !== undefined)
        assert.ok(AutoMovieEngineVector3.distance(read.translation, built.translation) <= 1e-9, bone);
    });
    for (let i = 0; i < frames.length; ++i) {
      const a = frames[i];
      const b = again[i];
      assert.ok(a !== undefined && b !== undefined);
      assert.ok(AutoMovieEngineVector3.distance(a.translation, b.translation) <= 1e-12);
    }
  });

  test("hangs the jaw, the lip and the ears the animal lays from the head, and no face bone it does not lay", (): void => {
    for (const animal of [horse, dog]) {
      const rig = prepareOfQuadrupedSkeletonArchetype(animal)(animal);
      for (const bone of AutoMovieArchetypeQuadrupedBody.FACE) {
        const joint = rig.bones.find((each) => each.bone === bone);
        if (animal.parts.some((part) => part.id === bone)) assert.equal(joint?.parent, "head", `${animal.archetype} ${bone}`);
        else assert.equal(joint, undefined, `${animal.archetype} ${bone}`);
      }
    }
  });

  test("turns each joint on its bar's anatomical axes: flexion about the lateral axis square to the bar, twist along it", (): void => {
    const rig = prepareOfQuadrupedSkeletonArchetype(horse)(horse);
    const frames = prepareQuadrupedFrames(horse, QUADRUPED_SKELETON_BONES)(horse);
    for (const { bone, joint } of rig.bones) {
      assert.equal(joint.type, "spherical");
      if (joint.type !== "spherical") continue;
      const frame = frames[QUADRUPED_SKELETON_BONES.indexOf(bone)]!;
      const flexion = AutoMovieEngineQuaternion.rotateVector(frame.rotation, joint.axes.flexion);
      const twist = AutoMovieEngineQuaternion.rotateVector(frame.rotation, joint.axes.twist);
      const along = AutoMovieEngineQuaternion.rotateVector(frame.rotation, { x: 0, y: 1, z: 0 });
      const lateral = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract({ x: 1, y: 0, z: 0 }, AutoMovieEngineVector3.scale(along, along.x)),
      );
      assert.ok(AutoMovieEngineVector3.distance(twist, along) <= 1e-12, bone);
      assert.ok(AutoMovieEngineVector3.distance(flexion, lateral) <= 1e-12, bone);
    }
  });

  test("bounds each measured joint by the dm_control dog's ranges and keeps the rest inside them", (): void => {
    for (const animal of [horse, dog]) {
      const rig = prepareOfQuadrupedSkeletonArchetype(animal)(animal);
      for (const { bone, joint } of rig.bones) {
        if (joint.type !== "spherical") continue;
        if (bone === "trunk" || bone === "lip" || bone === "leftEar" || bone === "rightEar") {
          assert.equal(joint.limit.type, "free", `${animal.archetype} ${bone}`);
          continue;
        }
        const box = constraint(rig, bone);
        for (const axis of ["flexion", "abduction", "twist"] as const) {
          const [min, max] = range(box[axis]);
          assert.ok(min <= 0 && 0 <= max && -180 <= min && max <= 180, `${animal.archetype} ${bone} ${axis} [${min}, ${max}]`);
        }
      }
      // The rest reads within every bound.
      assert.doesNotThrow(() => AutoMovieEngineKinematics.prepareArticulatedRig(rig).demand().read());
    }
    const rig = prepareOfQuadrupedSkeletonArchetype(dog)(dog);
    const frames = prepareQuadrupedFrames(dog, QUADRUPED_SKELETON_BONES)(dog);
    // A limb joint keeps the dm_control dog's range of the angle between its two segments: the rig's bound plus the
    // sagittal angle its bar turns from its parent at rest is the dog's bound plus the angle at the dog's zero pose.
    for (const [bone, child, parent, bounds] of [
      ["leftForePastern", DOG.finger, DOG.metacarpus, [-15, 100]],
      ["leftHindPastern", DOG.toe, DOG.metatarsus, [-15, 70]],
    ] as const) {
      const turned: number = pitch(child) - pitch(parent) - rest(frames, bone);
      near(constraint(rig, bone).flexion, [bounds[0] + turned, bounds[1] + turned], bone);
    }
    // The elbow, carpus, stifle and tarsus keep a dog's goniometry: both sides' ±2 SD envelope of the included angle
    // on the side the flexion closes, moved by the included angle the bar and its parent make there at rest.
    for (const [bone, side, flexion, extension] of [
      ["leftForeRadius", "cranial", 25, 196],
      ["leftForeCannon", "caudal", 18, 220],
      ["leftHindTibia", "caudal", 39, 190],
      ["leftHindCannon", "cranial", 25, 202],
    ] as const) {
      const up = AutoMovieEngineQuaternion.rotateVector(frames[QUADRUPED_SKELETON_BONES.indexOf(QUADRUPED_SKELETON_PARENTS[bone]!)]!.rotation, { x: 0, y: -1, z: 0 });
      const down = AutoMovieEngineQuaternion.rotateVector(frames[QUADRUPED_SKELETON_BONES.indexOf(bone)]!.rotation, { x: 0, y: 1, z: 0 });
      const toward = (v: Vector): number => (Math.atan2(-v.z, v.y) * 180) / Math.PI;
      const back = (((toward(down) - toward(up)) % 360) + 360) % 360;
      near(constraint(rig, bone).flexion, side === "caudal" ? [back - extension, back - flexion] : [flexion - (360 - back), extension - (360 - back)], bone);
    }
    // The hip's parent, the pelvis, lies level with the trunk in both, so the femur keeps its own sagittal angle.
    const femur: number = pitch(DOG.femur) - sagittal(along(frames, "leftHindFemur"));
    near(constraint(rig, "leftHindFemur").flexion, [-130 + femur, 60 + femur], "hip");
    // On the dog's near-vertical femur its forward axis is abduction and its up axis twist, mirrored on the right.
    near(constraint(rig, "leftHindFemur").abduction, [-90, 30], "left hip");
    near(constraint(rig, "rightHindFemur").abduction, [-30, 90], "right hip");
    near(constraint(rig, "leftHindFemur").twist, [-20, 20], "hip twist");
    // The lumbar chain's four extending joints, carried by one coarse joint.
    near(constraint(rig, "hindquarters").flexion, [-98, 98], "lumbar");
    // The atlas nods about the dog's right; the stifle's other axes turn with the coarse bar.
    near(constraint(rig, "head").flexion, [-30, 15], "atlas");
    near(constraint(rig, "leftHindTibia").twist, [-180, 180], "knee twist");
  });

  test("bounds an equid's measured distal joint by the clinical included angles at its own rest", (): void => {
    const rig = prepareOfQuadrupedSkeletonArchetype(horse)(horse);
    const frames = prepareQuadrupedFrames(horse, QUADRUPED_SKELETON_BONES)(horse);
    const [min, max] = range(constraint(rig, "leftForeCannon").flexion);
    const limits = readEquineJointLimits("leftForeCannon").limits;
    assert.ok(limits !== null && limits.side === "caudal");
    // The carpus's palmar angle at rest, from the forearm up to the cannon down through the back of the limb.
    const up = AutoMovieEngineQuaternion.rotateVector(frames[QUADRUPED_SKELETON_BONES.indexOf("leftForeRadius")]!.rotation, { x: 0, y: -1, z: 0 });
    const down = AutoMovieEngineQuaternion.rotateVector(frames[QUADRUPED_SKELETON_BONES.indexOf("leftForeCannon")]!.rotation, { x: 0, y: 1, z: 0 });
    const toward = (v: { x: number; y: number; z: number }): number => (Math.atan2(-v.z, v.y) * 180) / Math.PI;
    const back = (((toward(down) - toward(up)) % 360) + 360) % 360;
    // The tables measure the carpus extended only standing under full weight, which a loaded carpus passes: only flexion bounds it.
    assert.ok(min === -180 && Math.abs(max - (back - limits.flexion)) <= 1e-9, `[${min}, ${max}] at rest ${back}`);
    // The elbow's extension is a handler's passive maximum, so it bounds the radius on both sides.
    const elbow = readEquineJointLimits("leftForeRadius").limits;
    assert.ok(elbow !== null);
    const [low, high] = range(constraint(rig, "leftForeRadius").flexion);
    assert.ok(low > -180 && high < 180 && high - low <= elbow.extension - elbow.flexion + 1e-9, `elbow [${low}, ${high}]`);
  });
});
