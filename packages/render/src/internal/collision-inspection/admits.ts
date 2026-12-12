import * as THREE from "three";

import { supportsStockDisplayedSurface } from "../displayed-geometry/supportsStockDisplayedSurface";
import { isFormationCycleMaterial } from "../formation-instancing/isFormationCycleMaterial";
import { readMaterialShaderPatches } from "../material-textures/readMaterialShaderPatches";

/**
 * Admit stock surfaces drawn by the default program, or by the formation cycle
 * program when the batch has a cycle: the cycle's patch alone, since the
 * envelope follows only the cycle's vertex law and another patch would move the
 * drawn vertices off it.
 */
export function admits(mesh: THREE.InstancedMesh, cyclic: boolean): boolean {
  const materials: THREE.Material[] = [mesh.material].flat();
  return (
    materials.length !== 0 &&
    materials.every((material: THREE.Material): boolean =>
      supportsStockDisplayedSurface(material, "collision"),
    ) &&
    materials.every((material: THREE.Material): boolean =>
      cyclic
        ? isFormationCycleMaterial(material) &&
          readMaterialShaderPatches(material).length === 1
        : material.onBeforeCompile === THREE.Material.prototype.onBeforeCompile,
    ) &&
    mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender &&
    !mesh.geometry.morphAttributes.position?.length
  );
}
