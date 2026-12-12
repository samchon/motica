import type { Material, Mesh } from "three";

import { isMaterial } from "../three-kinds/isMaterial";
import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";
import { STOCK_CAMERA_THREE } from "./STOCK_CAMERA_THREE";
import { stockOpaqueDepthMaterial } from "./stockOpaqueDepthMaterial";

/**
 * Admits the native raycast only for the matching ordinary opaque depth path.
 */
export function supportsRay(
  mesh: Mesh,
  runtimes: readonly ICameraThreeRuntime[] = STOCK_CAMERA_THREE,
): boolean {
  if (
    !runtimes.some(({ Mesh, Object3D }: ICameraThreeRuntime): boolean =>
      mesh.constructor === Mesh &&
      mesh.raycast === Mesh.prototype.raycast &&
      mesh.getVertexPosition === Mesh.prototype.getVertexPosition &&
      mesh.onBeforeRender === Object3D.prototype.onBeforeRender &&
      mesh.onAfterRender === Object3D.prototype.onAfterRender,
    ) ||
    mesh.geometry.morphAttributes.position?.length ||
    mesh.geometry.getAttribute("position") === undefined
  )
    return false;
  const material: Material | Material[] = mesh.material;
  return (
    isMaterial(material) &&
    material.visible &&
    stockOpaqueDepthMaterial(material, runtimes)
  );
}
