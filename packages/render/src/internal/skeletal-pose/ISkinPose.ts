import type * as THREE from "three";

import type { ISkinPoseMesh } from "./ISkinPoseMesh";
import type { ISkinPoseMorph } from "./ISkinPoseMorph";
import type { ISkinPosePosition } from "./ISkinPosePosition";
import type { ISkinPoseSkin } from "./ISkinPoseSkin";

/**
 * The CPU pose of one skinned mesh: posed positions under a complete
 * dependency key, the exact extent, and the joint-only safe sphere, with the
 * keys and joint table they were computed from.
 *
 * `PosedSkinnedMesh` owns one and documents the operator order, the
 * key and the sphere's derivation. {@link createSkinPose} opens one,
 * {@link evaluateSkinPose} brings its vertices to the current key,
 * {@link encloseSkinPose} writes the joint-only sphere and
 * {@link resetSkinPose} forgets it.
 */
export interface ISkinPose {
  /** The skinned mesh this pose belongs to. */
  readonly mesh: ISkinPoseMesh;

  /** Posed local positions under the key, three per vertex. */
  posed: Float32Array;

  /** Unpadded posed box of the cache. */
  readonly extent: THREE.Box3;

  /** Largest distance of a cached vertex from the centre of extent. */
  radius: number;

  /** Padding for GPU float32 rounding at the largest cached coordinate. */
  padding: number;

  /** The skin attributes and weighted slots read, or null before any. */
  skin: ISkinPoseSkin | null;

  /** The position attribute the rest sphere was computed from. */
  restPosition: ISkinPosePosition | null;

  /** The rest positions' bounding sphere about their box centre. */
  readonly rest: THREE.Sphere;

  /** The skinning method the joint table was written for. */
  paletteMethod: ISkinPoseMesh["method"] | null;

  /** The skeleton the joint table was written from. */
  paletteSkeleton: THREE.Skeleton | null;

  /** Whether the joint table must be checked at the next query. */
  palettePending: boolean;

  /** The joint table, `SKIN_JOINT_STRIDE` entries per skeleton slot. */
  palette: Float64Array;

  /**
   * The stretch table of a {@link HelperStretchSkeleton}, `SKIN_STRETCH_STRIDE`
   * entries per skeleton slot, or null for any other skeleton.
   */
  stretch: Float64Array | null;

  /** Inverse of the original bind, independent of the current placement. */
  stretchInverse: THREE.Matrix4 | null;

  /**
   * The bind matrix, its inverse and each weighted joint's world and inverse
   * rest matrices the joint table was written from, 16 elements each.
   */
  matrices: Float64Array;

  /** The position attribute the posed cache was computed from. */
  posePosition: ISkinPosePosition | null;

  /** The live morph targets the posed cache was computed with. */
  poseMorphs: ISkinPoseMorph[];

  /** Whether those morphs were relative. */
  poseMorphsRelative: boolean;

  /**
   * Whether the joint-only sphere is usable, or undefined until computed for
   * the current key.
   */
  enclosure: boolean | undefined;

  /** The joint-only sphere when usable. */
  readonly envelope: THREE.Sphere;
}
