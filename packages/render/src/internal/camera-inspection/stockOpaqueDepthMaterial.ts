import * as THREE from "three";

import { hasMaterialDisplacement } from "../displayed-geometry/hasMaterialDisplacement";
import { isMeshBasicMaterial } from "../three-kinds/isMeshBasicMaterial";
import { isMeshLambertMaterial } from "../three-kinds/isMeshLambertMaterial";
import { isMeshPhongMaterial } from "../three-kinds/isMeshPhongMaterial";
import { isMeshPhysicalMaterial } from "../three-kinds/isMeshPhysicalMaterial";
import { isMeshStandardMaterial } from "../three-kinds/isMeshStandardMaterial";
import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";
import { STOCK_CAMERA_THREE } from "./STOCK_CAMERA_THREE";

/** Admit stock depth coverage reproducible by CPU rays or a binary mask. */
export function stockOpaqueDepthMaterial(
  material: THREE.Material,
  runtimes: readonly ICameraThreeRuntime[] = STOCK_CAMERA_THREE,
): boolean {
  return (
    (isMeshBasicMaterial(material) ||
      isMeshStandardMaterial(material) ||
      isMeshPhysicalMaterial(material) ||
      isMeshLambertMaterial(material) ||
      isMeshPhongMaterial(material)) &&
    runtimes.some((runtime: ICameraThreeRuntime): boolean =>
      (material.constructor === runtime.MeshBasicMaterial ||
        material.constructor === runtime.MeshStandardMaterial ||
        material.constructor === runtime.MeshPhysicalMaterial ||
        material.constructor === runtime.MeshLambertMaterial ||
        material.constructor === runtime.MeshPhongMaterial) &&
      material.onBeforeCompile === runtime.Material.prototype.onBeforeCompile &&
      material.onBeforeRender === runtime.Material.prototype.onBeforeRender,
    ) &&
    material.precision === null &&
    (!isMeshPhysicalMaterial(material) || material.transmission === 0) &&
    !material.transparent &&
    material.opacity === 1 &&
    (material.blending === THREE.NormalBlending ||
      material.blending === THREE.NoBlending) &&
    material.alphaTest === 0 &&
    !material.alphaHash &&
    !material.alphaToCoverage &&
    !material.wireframe &&
    !material.polygonOffset &&
    !material.stencilWrite &&
    material.depthTest &&
    material.depthWrite &&
    material.depthFunc === THREE.LessEqualDepth &&
    material.colorWrite &&
    !material.clippingPlanes?.length &&
    !hasMaterialDisplacement(material)
  );
}
