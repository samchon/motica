import * as THREE from "three";

import { HelperStretchSkeleton } from "../skeletal-pose/HelperStretchSkeleton";
import { readHelperSkinBone } from "../skeletal-pose/readHelperSkinBone";

/**
 * The skeleton a skin's joints bind, one slot per joint.
 *
 * A linear blend binds each helper's stretch bone, whose world carries the
 * helper's scale, so Three's matrices scale the skin before the rigid motion
 * exactly as the engine's linear blend does. A dual quaternion blend binds
 * the rigid frames and, when any joint is a helper, takes a
 * {@link HelperStretchSkeleton} that hands the shader each helper's stretch
 * apart from its rigid part.
 *
 * @param bones The joints' bones: humanoid bones, helper frames or roll
 *   helpers, in skin joint order.
 * @param dualQuaternion Whether the skin blends dual quaternions.
 */
export function buildSkinSkeleton(
  bones: readonly THREE.Bone[],
  dualQuaternion: boolean,
): THREE.Skeleton {
  const stretches: (THREE.Object3D | null)[] = bones.map(
    (bone: THREE.Bone): THREE.Object3D | null =>
      readHelperSkinBone(bone) ?? null,
  );
  if (!dualQuaternion)
    return new THREE.Skeleton(
      bones.map(
        (bone: THREE.Bone, j: number): THREE.Bone =>
          (stretches[j] as THREE.Bone | null) ?? bone,
      ),
    );
  if (stretches.every((stretch: THREE.Object3D | null): boolean => stretch === null))
    return new THREE.Skeleton([...bones]);
  return new HelperStretchSkeleton([...bones], stretches);
}
