import type * as THREE from "three";

/**
 * The stretch bone `buildSkeletonHelperBones` hung under a helper's frame: it
 * carries the helper's scale alone, so the skin scales while the helper's
 * children ride the unscaled frame. Undefined for any other object.
 */
export function readHelperSkinBone(
  frame: THREE.Object3D,
): THREE.Object3D | undefined {
  return frame.children.find(
    (child: THREE.Object3D): boolean =>
      child.userData.automovieHelperSkin === true,
  );
}
