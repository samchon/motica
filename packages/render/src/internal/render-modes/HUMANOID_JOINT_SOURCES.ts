import type * as THREE from "three";

import type { HumanoidJointSource } from "./HumanoidJointSource";

/**
 * The figures that pose humanoid joints without `THREE.Bone` objects, keyed by
 * the object that draws them. Polygon drawings and instanced polygon actors
 * register at build, so the pose pass reads them beside skinned skeletons.
 */
export const HUMANOID_JOINT_SOURCES: WeakMap<
  THREE.Object3D,
  HumanoidJointSource
> = new WeakMap();
