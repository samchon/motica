import * as THREE from "three";

import "../skeletal-pose/createDualQuaternionSkinningShaderPatch";
import { isMaterial } from "../three-kinds/isMaterial";
import { matchesStockDisplayShader } from "./matchesStockDisplayShader";
import { supportsStockDisplayedSurface } from "./supportsStockDisplayedSurface";

/**
 * Admit a stock vertex path whose geometric output the caller can read.
 */
export function supportsStockDisplayedMaterial(
  mesh: THREE.Mesh,
  coverage: "opaque" | "collision" = "opaque",
): boolean {
  const material: THREE.Material | THREE.Material[] = mesh.material;
  return (
    isMaterial(material) &&
    supportsStockDisplayedSurface(material, coverage) &&
    matchesStockDisplayShader(mesh, material) &&
    mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender
  );
}
