import type * as THREE from "three";

/**
 * One posed skeleton's OpenPose BODY_18 joints and hands in world metres, as
 * `derivePoseCoco18Pose` derives them. A joint the rig cannot produce is null
 * and draws nothing, as a detector's missed keypoint draws nothing.
 */
export interface IPoseCoco18Pose {
  /** The 18 body joints in BODY_18 order; null where the rig lacks the bone. */
  body: readonly (THREE.Vector3 | null)[];
  /** The left hand's 21 keypoints (wrist, then fingers) or null without it. */
  leftHand: readonly (THREE.Vector3 | null)[] | null;
  /** The right hand's 21 keypoints or null without it. */
  rightHand: readonly (THREE.Vector3 | null)[] | null;
}
