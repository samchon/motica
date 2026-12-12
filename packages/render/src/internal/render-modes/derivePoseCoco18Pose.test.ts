import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieHumanoidBone } from "@automovie/interface";
import * as THREE from "three";

import type { IPoseCoco18Pose } from "./IPoseCoco18Pose";
import { POSE_COCO18_FACE } from "./POSE_COCO18_FACE";
import { derivePoseCoco18Pose } from "./derivePoseCoco18Pose";
import { readPoseHandedness } from "./readPoseHandedness";

describe("derivePoseCoco18Pose", (): void => {
  function at(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z);
  }

  /** Every joint within 1e-12 m of its expected place, nulls matching. */
  function near(
    actual: readonly (THREE.Vector3 | null)[],
    expected: readonly (THREE.Vector3 | null)[],
  ): void {
    assert.equal(actual.length, expected.length);
    actual.forEach((joint: THREE.Vector3 | null, i: number): void => {
      const want: THREE.Vector3 | null = expected[i]!;
      if (want === null) assert.equal(joint, null, `joint ${i}`);
      else
        assert.ok(
          joint !== null && joint.distanceTo(want) < 1e-12,
          `joint ${i}: ${joint?.toArray()} vs ${want.toArray()}`,
        );
    });
  }

  /** A figure facing +Z with +Y up, its left toward +X as a body's is. */
  function rig(): Map<AutoMovieHumanoidBone, THREE.Vector3> {
    return new Map<AutoMovieHumanoidBone, THREE.Vector3>([
      ["hips", at(0, 1, 0)],
      ["spine", at(0, 1.2, 0)],
      ["neck", at(0, 1.5, 0)],
      ["head", at(0, 1.65, 0)],
      ["leftEye", at(0.03, 1.7, 0.12)],
      ["rightEye", at(-0.03, 1.7, 0.12)],
      ["leftShoulder", at(0.15, 1.5, 0)],
      ["leftUpperArm", at(0.2, 1.45, 0)],
      ["leftLowerArm", at(0.25, 1.15, 0)],
      ["leftHand", at(0.28, 0.85, 0)],
      ["rightUpperArm", at(-0.2, 1.45, 0)],
      ["rightLowerArm", at(-0.25, 1.15, 0)],
      ["rightHand", at(-0.28, 0.85, 0)],
      ["leftUpperLeg", at(0.1, 0.95, 0)],
      ["leftLowerLeg", at(0.1, 0.5, 0)],
      ["leftFoot", at(0.1, 0.08, 0)],
      ["rightUpperLeg", at(-0.1, 0.95, 0)],
      ["rightLowerLeg", at(-0.1, 0.5, 0)],
      ["rightFoot", at(-0.1, 0.08, 0)],
      ["leftIndexProximal", at(0.29, 0.8, 0.02)],
      ["leftIndexIntermediate", at(0.3, 0.76, 0.03)],
      ["leftIndexDistal", at(0.31, 0.73, 0.04)],
    ]);
  }

  /** The figure's pose, its placement proper unless `handedness` says not. */
  function derive(
    bones: ReadonlyMap<AutoMovieHumanoidBone, THREE.Vector3>,
    handedness: 1 | -1 = 1,
  ): IPoseCoco18Pose {
    return derivePoseCoco18Pose({ bones, handedness });
  }

  /** `rig` without its eye bones. */
  function eyeless(): Map<AutoMovieHumanoidBone, THREE.Vector3> {
    const bones: Map<AutoMovieHumanoidBone, THREE.Vector3> = rig();
    bones.delete("leftEye");
    bones.delete("rightEye");
    return bones;
  }

  /** Every bone of `bones` carried by `matrix`. */
  function moved(
    bones: ReadonlyMap<AutoMovieHumanoidBone, THREE.Vector3>,
    matrix: THREE.Matrix4,
  ): Map<AutoMovieHumanoidBone, THREE.Vector3> {
    return new Map(
      [...bones].map(
        ([bone, joint]: [AutoMovieHumanoidBone, THREE.Vector3]): [
          AutoMovieHumanoidBone,
          THREE.Vector3,
        ] => [bone, joint.clone().applyMatrix4(matrix)],
      ),
    );
  }

  test("places joints at bones, shoulders at the upper-arm heads", (): void => {
    const pose = derive(rig());
    // 2/5 shoulders, 3/6 elbows, 4/7 wrists.
    assert.deepEqual(pose.body[2], at(-0.2, 1.45, 0));
    assert.deepEqual(pose.body[5], at(0.2, 1.45, 0));
    assert.deepEqual(pose.body[3], at(-0.25, 1.15, 0));
    assert.deepEqual(pose.body[6], at(0.25, 1.15, 0));
    assert.deepEqual(pose.body[4], at(-0.28, 0.85, 0));
    assert.deepEqual(pose.body[7], at(0.28, 0.85, 0));
    // 8/11 hips, 9/12 knees, 10/13 ankles.
    assert.deepEqual(pose.body[8], at(-0.1, 0.95, 0));
    assert.deepEqual(pose.body[11], at(0.1, 0.95, 0));
    assert.deepEqual(pose.body[9], at(-0.1, 0.5, 0));
    assert.deepEqual(pose.body[13], at(0.1, 0.08, 0));
  });

  test("computes the neck as the shoulders' midpoint, never the neck bone", (): void => {
    const pose = derive(rig());
    assert.deepEqual(pose.body[1], at(0, 1.45, 0));
  });

  test("places nose and ears at MakeHuman's proportions of the eye spacing", (): void => {
    // Eye spacing 0.06 m; up +Y, forward +Z (the eyes' offset), left +X.
    const pose = derive(rig());
    near(
      [0, 14, 15, 16, 17].map((i: number): THREE.Vector3 | null => pose.body[i] ?? null),
      [
        at(0, 1.6637918, 0.1627482),
        at(-0.03, 1.7, 0.12),
        at(0.03, 1.7, 0.12),
        at(-0.069951, 1.6837616, 0.0517188),
        at(0.069951, 1.6837616, 0.0517188),
      ],
    );
  });

  test("places the face of a rig without eye bones from its head and shoulders", (): void => {
    // Spacing 0.35594 x the head's 0.2 m above the neck; up +Y, left +X and
    // forward left x up, +Z; offsets are spacings from the eyes' midpoint.
    const { spacing, eyes, nose, ear } = POSE_COCO18_FACE;
    const s: number = 0.2 * spacing;
    const mid: THREE.Vector3 = at(0, 1.65 + s * eyes.up, s * eyes.forward);
    const pose = derive(eyeless());
    near(
      [0, 14, 15, 16, 17].map((i: number): THREE.Vector3 | null => pose.body[i] ?? null),
      [
        at(0, mid.y + s * nose.up, mid.z + s * nose.forward),
        at(-s / 2, mid.y, mid.z),
        at(s / 2, mid.y, mid.z),
        at(-s * ear.side, mid.y + s * ear.up, mid.z + s * ear.forward),
        at(s * ear.side, mid.y + s * ear.up, mid.z + s * ear.forward),
      ],
    );
  });

  test("turns and moves the face with the body, eye bones or not", (): void => {
    const matrix: THREE.Matrix4 = new THREE.Matrix4().compose(
      at(3, -0.5, 7),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, -2.1, 0.3)),
      at(1, 1, 1),
    );
    for (const bones of [rig(), eyeless()]) {
      const still = derive(bones);
      near(
        derive(moved(bones, matrix), readPoseHandedness(matrix)).body,
        still.body.map(
          (joint: THREE.Vector3 | null): THREE.Vector3 | null =>
            joint?.clone().applyMatrix4(matrix) ?? null,
        ),
      );
    }
  });

  test("mirrors the face with a reflected figure, eye bones or not", (): void => {
    // A floor reflection: the eyes tell the way the face looks, and without
    // them the placement's handedness turns the body's left x up.
    const mirror: THREE.Matrix4 = new THREE.Matrix4().makeScale(1, -1, 1);
    assert.equal(readPoseHandedness(mirror), -1);
    for (const bones of [rig(), eyeless()]) {
      const still = derive(bones);
      near(
        derive(moved(bones, mirror), readPoseHandedness(mirror)).body,
        still.body.map(
          (joint: THREE.Vector3 | null): THREE.Vector3 | null =>
            joint?.clone().applyMatrix4(mirror) ?? null,
        ),
      );
    }
  });

  test("extends a fingertip one distal segment past the distal bone", (): void => {
    const pose = derive(rig());
    const hand: readonly (THREE.Vector3 | null)[] = pose.leftHand!;
    assert.deepEqual(hand[0], at(0.28, 0.85, 0));
    // Index finger chain: keypoints 5-8.
    assert.deepEqual(hand[5], at(0.29, 0.8, 0.02));
    assert.deepEqual(hand[6], at(0.3, 0.76, 0.03));
    assert.deepEqual(hand[7], at(0.31, 0.73, 0.04));
    assert.deepEqual(hand[8], at(0.32, 0.7, 0.05));
    // Fingers the rig omits produce no keypoints.
    assert.equal(hand[1], null);
    assert.equal(hand[4], null);
    assert.equal(hand[9], null);
  });

  test("omits joints and hands whose bones a rig lacks", (): void => {
    const pose = derive(
      new Map<AutoMovieHumanoidBone, THREE.Vector3>([
        ["hips", at(0, 1, 0)],
        ["head", at(0, 1.65, 0)],
        ["leftUpperArm", at(0.2, 1.45, 0)],
      ]),
    );
    // Without both shoulders there is no neck and no head frame.
    assert.deepEqual(
      [0, 1, 2, 14, 15, 16, 17].map((i: number): THREE.Vector3 | null => pose.body[i] ?? null),
      [null, null, null, null, null, null, null],
    );
    assert.deepEqual(pose.body[5], at(0.2, 1.45, 0));
    assert.equal(pose.leftHand, null);
    assert.equal(pose.rightHand, null);
  });
});
