import type * as THREE from "three";

import "../scene-assembly/declareThreeTypeFlags";

/** Whether a mesh's material slot holds one material rather than a list. */
export function isMaterial(
  value: THREE.Material | readonly THREE.Material[],
): value is THREE.Material {
  return !Array.isArray(value);
}
