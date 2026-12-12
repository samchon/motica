import { Camera, Mesh, Object3D } from "three";

import { supportsStockDisplayedMaterial } from "../displayed-geometry/supportsStockDisplayedMaterial";
import { isAutoMovieSkinnedMesh } from "../three-kinds/isAutoMovieSkinnedMesh";
import { isLine } from "../three-kinds/isLine";
import { isMesh } from "../three-kinds/isMesh";
import { isPoints } from "../three-kinds/isPoints";
import { isSprite } from "../three-kinds/isSprite";
import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";
import { STOCK_CAMERA_THREE } from "./STOCK_CAMERA_THREE";
import { keepsVertices } from "./keepsVertices";

/**
 * List the drawables of a required subject whose current geometry the CPU can
 * read.
 *
 * Admits two vertex paths. A rigid `Mesh` keeps the stock pre-render callbacks,
 * has no position morphs and no material that moves vertices on the GPU, so its
 * buffer positions times its world matrix are what the delivery draws. An
 * `AutoMovieRenderSkinnedMesh` with a stock surface whose shader matches its skinning
 * method reads posed positions from the skin's own CPU evaluation, which agrees
 * with the GPU blend within the mesh's stated float32 tolerance.
 *
 * @param target Resolved displayed root of the required subject.
 * @param camera Delivery camera; only objects on its layers are drawn by it.
 * @returns Every visible drawable mesh of the subject, or undefined when one
 *   visible drawable has a vertex path the CPU cannot reproduce. An empty list
 *   means the subject draws no mesh.
 */
export function listCameraSubjectMeshes(
  target: Object3D,
  camera: Camera,
  runtimes: readonly ICameraThreeRuntime[] = STOCK_CAMERA_THREE,
): Mesh[] | undefined {
  const meshes: Mesh[] = [];
  let supported: boolean = true;
  target.traverseVisible((object: Object3D): void => {
    if (!supported || !object.layers.test(camera.layers)) return;
    if (!isMesh(object)) {
      if (
        isLine(object) ||
        isPoints(object) ||
        isSprite(object)
      )
        supported = false;
      return;
    }
    if (
      object.geometry.getAttribute("position") === undefined ||
      !runtimes.some(({ Object3D }: ICameraThreeRuntime): boolean =>
        object.onAfterRender === Object3D.prototype.onAfterRender,
      )
    ) {
      supported = false;
      return;
    }

    // The owned skin's CPU pose matches only its own admitted shader route.
    if (isAutoMovieSkinnedMesh(object)) {
      if (supportsStockDisplayedMaterial(object)) meshes.push(object);
      else supported = false;
      return;
    }
    if (
      !runtimes.some(({ Mesh, Object3D }: ICameraThreeRuntime): boolean =>
        object.constructor === Mesh &&
        object.onBeforeRender === Object3D.prototype.onBeforeRender,
      ) ||
      object.geometry.morphAttributes.position?.length ||
      !keepsVertices(object.material, runtimes)
    ) {
      supported = false;
      return;
    }
    meshes.push(object);
  });
  return supported ? meshes : undefined;
}
