import type { Material } from "three";

import { hasMaterialDisplacement } from "../displayed-geometry/hasMaterialDisplacement";
import { isShaderMaterial } from "../three-kinds/isShaderMaterial";
import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";
import { STOCK_CAMERA_THREE } from "./STOCK_CAMERA_THREE";

/**
 * Shader hooks and vertex displacement can move vertices away from the buffer.
 */
export function keepsVertices(
  input: Material | Material[],
  runtimes: readonly ICameraThreeRuntime[] = STOCK_CAMERA_THREE,
): boolean {
  const materials: Material[] = [input].flat();
  return materials.every(
    (material: Material): boolean =>
      !isShaderMaterial(material) &&
      runtimes.some(({ Material }: ICameraThreeRuntime): boolean =>
        material.onBeforeCompile === Material.prototype.onBeforeCompile &&
        material.onBeforeRender === Material.prototype.onBeforeRender,
      ) &&
      !hasMaterialDisplacement(material),
  );
}
