import * as THREE from "three";

import { AUTHORED_BLEND } from "../material-textures/AUTHORED_BLEND";
import "../skeletal-pose/createDualQuaternionSkinningShaderPatch";
import { isMeshBasicMaterial } from "../three-kinds/isMeshBasicMaterial";
import { isMeshLambertMaterial } from "../three-kinds/isMeshLambertMaterial";
import { isMeshPhongMaterial } from "../three-kinds/isMeshPhongMaterial";
import { isMeshStandardMaterial } from "../three-kinds/isMeshStandardMaterial";
import { hasMaterialDisplacement } from "./hasMaterialDisplacement";

/**
 * Admit one stock surface material, leaving its vertex program to the caller.
 * Collision can use a source-authored uniform blend that still has a visible
 * surface. Opaque depth checks require solid image coverage.
 */
export function supportsStockDisplayedSurface(
  material: THREE.Material,
  coverage: "opaque" | "collision" = "opaque",
): boolean {
  return (
    (isMeshStandardMaterial(material) ||
      isMeshBasicMaterial(material) ||
      isMeshLambertMaterial(material) ||
      isMeshPhongMaterial(material)) &&
    material.visible &&
    (!material.transparent ||
      (coverage === "collision" &&
        material.userData[AUTHORED_BLEND] === true &&
        material.opacity > 0 &&
        material.map === null &&
        material.alphaMap === null)) &&
    !material.wireframe &&
    !material.alphaHash &&
    material.alphaTest === 0 &&
    !material.clippingPlanes?.length &&
    !hasMaterialDisplacement(material) &&
    material.side !== THREE.BackSide &&
    material.onBeforeRender === THREE.Material.prototype.onBeforeRender
  );
}
