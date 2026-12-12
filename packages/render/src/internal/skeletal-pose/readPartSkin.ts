import type * as THREE from "three";

/**
 * Whether `buildModel` bound this mesh over its model's own parts.
 *
 * Its skeleton's bones are the joint parts' stand-ins, named by part id, so
 * no humanoid reader may take them for a figure's bones. The flag is an
 * internal typed handoff from the builder, carried by `Object3D.clone`; a
 * foreign userData value is not admitted by this lookup.
 */
export function readPartSkin(object: THREE.Object3D): boolean {
  return object.userData.automoviePartSkin === true;
}
