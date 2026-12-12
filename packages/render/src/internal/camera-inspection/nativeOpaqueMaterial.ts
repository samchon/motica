import * as THREE from "three";

import { stockOpaqueDepthMaterial } from "./stockOpaqueDepthMaterial";

/**
 * Admits only built-in rigid surface coverage reproduced by the binary mask.
 */
export function nativeOpaqueMaterial(material: THREE.Material): boolean {
  return (
    material.side === THREE.FrontSide &&
    stockOpaqueDepthMaterial(material)
  );
}
