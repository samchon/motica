import type { AutoMovieHumanoidBone } from "@automovie/interface";
import * as THREE from "three";

import type { IPoseCoco18Pose } from "./IPoseCoco18Pose";
import type { IPoseFigure } from "./IPoseFigure";
import { POSE_COCO18_FACE } from "./POSE_COCO18_FACE";

/**
 * Derive a posed skeleton's OpenPose BODY_18 joints and 21-keypoint hands
 * from its bones' world positions.
 *
 * Joints are bones: shoulders at the upper-arm heads, elbows the forearms,
 * wrists the hands, hips the thighs, knees the shins, ankles the feet. The
 * neck is the shoulders' midpoint, as DWPose computes it from the detected
 * shoulders — never the neck bone. Eyes are the eye bones. Nose and ears have
 * no bones: they are placed in the head frame at `POSE_COCO18_FACE`'s
 * proportions of the eye spacing, measured on MakeHuman's base mesh. The frame
 * is `up` from the neck to the head joint, `side` along the eye bones (else
 * the shoulders) toward the figure's left, and `forward` the eyes' offset from
 * the head joint (else `side × up` times the figure's handedness: a body's
 * left, up and forward are right-handed, a mirrored body's left-handed). A rig
 * without eye bones places them at the same proportions of the head joint's
 * height above the neck. The face needs the head and both shoulders. A
 * fingertip extends its distal bone by one distal segment along the bone's
 * direction. A bone a rig omits produces no joint.
 */
export function derivePoseCoco18Pose(figure: IPoseFigure): IPoseCoco18Pose {
  const bones: ReadonlyMap<AutoMovieHumanoidBone, THREE.Vector3> =
    figure.bones;
  const leftShoulder: THREE.Vector3 | undefined = bones.get("leftUpperArm");
  const rightShoulder: THREE.Vector3 | undefined = bones.get("rightUpperArm");
  const neck: THREE.Vector3 | null =
    leftShoulder !== undefined && rightShoulder !== undefined
      ? leftShoulder.clone().add(rightShoulder).multiplyScalar(0.5)
      : null;

  const head: THREE.Vector3 | undefined = bones.get("head");
  const leftEyeBone: THREE.Vector3 | undefined = bones.get("leftEye");
  const rightEyeBone: THREE.Vector3 | undefined = bones.get("rightEye");
  let nose: THREE.Vector3 | null = null;
  let leftEye: THREE.Vector3 | null = null;
  let rightEye: THREE.Vector3 | null = null;
  let leftEar: THREE.Vector3 | null = null;
  let rightEar: THREE.Vector3 | null = null;
  if (
    head !== undefined &&
    leftShoulder !== undefined &&
    rightShoulder !== undefined &&
    neck !== null
  ) {
    const up: THREE.Vector3 = head.clone().sub(neck).normalize();
    const eyes: readonly [THREE.Vector3, THREE.Vector3] | null =
      leftEyeBone !== undefined && rightEyeBone !== undefined
        ? [leftEyeBone, rightEyeBone]
        : null;
    const [left, right]: readonly [THREE.Vector3, THREE.Vector3] = eyes ?? [
      leftShoulder,
      rightShoulder,
    ];
    const side: THREE.Vector3 = left.clone().sub(right);
    side.addScaledVector(up, -side.dot(up)).normalize();
    const spacing: number =
      eyes === null
        ? head.distanceTo(neck) * POSE_COCO18_FACE.spacing
        : left.distanceTo(right);
    // The eyes sit in front of the head joint, so their offset from it,
    // perpendicular to `up`, is the way the face looks, a mirrored figure's
    // too; without eyes, the placement's handedness turns `side × up`.
    const gaze: THREE.Vector3 =
      eyes === null
        ? new THREE.Vector3()
        : left.clone().add(right).multiplyScalar(0.5).sub(head);
    gaze.addScaledVector(up, -gaze.dot(up));
    const forward: THREE.Vector3 =
      gaze.lengthSq() === 0
        ? new THREE.Vector3()
            .crossVectors(side, up)
            .multiplyScalar(figure.handedness)
            .normalize()
        : gaze.normalize();
    const eyeMid: THREE.Vector3 =
      eyes === null
        ? head
            .clone()
            .addScaledVector(up, spacing * POSE_COCO18_FACE.eyes.up)
            .addScaledVector(forward, spacing * POSE_COCO18_FACE.eyes.forward)
        : left.clone().add(right).multiplyScalar(0.5);
    leftEye =
      eyes === null
        ? eyeMid.clone().addScaledVector(side, spacing / 2)
        : left.clone();
    rightEye =
      eyes === null
        ? eyeMid.clone().addScaledVector(side, -spacing / 2)
        : right.clone();
    nose = eyeMid
      .clone()
      .addScaledVector(up, spacing * POSE_COCO18_FACE.nose.up)
      .addScaledVector(forward, spacing * POSE_COCO18_FACE.nose.forward);
    leftEar = eyeMid
      .clone()
      .addScaledVector(side, spacing * POSE_COCO18_FACE.ear.side)
      .addScaledVector(up, spacing * POSE_COCO18_FACE.ear.up)
      .addScaledVector(forward, spacing * POSE_COCO18_FACE.ear.forward);
    rightEar = eyeMid
      .clone()
      .addScaledVector(side, -spacing * POSE_COCO18_FACE.ear.side)
      .addScaledVector(up, spacing * POSE_COCO18_FACE.ear.up)
      .addScaledVector(forward, spacing * POSE_COCO18_FACE.ear.forward);
  }

  const body: (THREE.Vector3 | null)[] = [
    nose,
    neck,
    rightShoulder?.clone() ?? null,
    bones.get("rightLowerArm")?.clone() ?? null,
    bones.get("rightHand")?.clone() ?? null,
    leftShoulder?.clone() ?? null,
    bones.get("leftLowerArm")?.clone() ?? null,
    bones.get("leftHand")?.clone() ?? null,
    bones.get("rightUpperLeg")?.clone() ?? null,
    bones.get("rightLowerLeg")?.clone() ?? null,
    bones.get("rightFoot")?.clone() ?? null,
    bones.get("leftUpperLeg")?.clone() ?? null,
    bones.get("leftLowerLeg")?.clone() ?? null,
    bones.get("leftFoot")?.clone() ?? null,
    rightEye,
    leftEye,
    rightEar,
    leftEar,
  ];
  return {
    body,
    leftHand: deriveHand(bones, "left"),
    rightHand: deriveHand(bones, "right"),
  };
}

/** Wrist plus five four-keypoint fingers, extending tips past distal bones. */
function deriveHand(
  bones: ReadonlyMap<AutoMovieHumanoidBone, THREE.Vector3>,
  side: "left" | "right",
): (THREE.Vector3 | null)[] | null {
  const wrist: THREE.Vector3 | undefined = bones.get(`${side}Hand`);
  if (wrist === undefined) return null;
  const joints: (THREE.Vector3 | null)[] = [wrist.clone()];
  const fingers: readonly (readonly [
    AutoMovieHumanoidBone,
    AutoMovieHumanoidBone,
    AutoMovieHumanoidBone,
  ])[] = [
    [
      `${side}ThumbMetacarpal`,
      `${side}ThumbProximal`,
      `${side}ThumbDistal`,
    ],
    [
      `${side}IndexProximal`,
      `${side}IndexIntermediate`,
      `${side}IndexDistal`,
    ],
    [
      `${side}MiddleProximal`,
      `${side}MiddleIntermediate`,
      `${side}MiddleDistal`,
    ],
    [
      `${side}RingProximal`,
      `${side}RingIntermediate`,
      `${side}RingDistal`,
    ],
    [
      `${side}LittleProximal`,
      `${side}LittleIntermediate`,
      `${side}LittleDistal`,
    ],
  ];
  for (const [base, middle, distal] of fingers) {
    const a: THREE.Vector3 | undefined = bones.get(base);
    const b: THREE.Vector3 | undefined = bones.get(middle);
    const c: THREE.Vector3 | undefined = bones.get(distal);
    joints.push(a?.clone() ?? null);
    joints.push(b?.clone() ?? null);
    joints.push(c?.clone() ?? null);
    // The tip carries the distal segment one segment further.
    const root: THREE.Vector3 | undefined = c ?? b;
    const toward: THREE.Vector3 | undefined = c !== undefined ? b ?? a : a;
    joints.push(
      root === undefined || toward === undefined
        ? null
        : root.clone().add(root.clone().sub(toward)),
    );
  }
  return joints;
}
