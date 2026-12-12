import { Box3, type Camera, Frustum, Matrix4, type Object3D, type Scene } from "three";

import { isLine } from "../three-kinds/isLine";
import { isMesh } from "../three-kinds/isMesh";
import { isPoints } from "../three-kinds/isPoints";
import { isSprite } from "../three-kinds/isSprite";
import type { ICameraRayCandidate } from "./ICameraRayCandidate";
import type { ICameraRayScene } from "./ICameraRayScene";
import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";
import { hasStockCameraBounds } from "./hasStockCameraBounds";
import { keepsVertices } from "./keepsVertices";
import { projectedRectangle } from "./projectedRectangle";
import { supportsRay } from "./supportsRay";

/**
 * Prepare culling and visibility facts once for every subject of this camera.
 *
 * Three's own frustum culling discards geometry before ray or triangle
 * accounting. A drawable with opaque stock raycasting supplies exact hits.
 * A stock vertex path with an unsupported material supplies a world box,
 * which can prove it does not obscure an individual ray. Other uncovered
 * drawables remain possible intervening surfaces.
 */
export function prepareCameraRayScene(
  scene: Scene,
  camera: Camera,
  runtimes: readonly ICameraThreeRuntime[],
): ICameraRayScene {
  const projection: Matrix4 = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const inverse: Matrix4 = projection.clone().invert();
  const frustum: Frustum = new Frustum().setFromProjectionMatrix(
    projection, camera.coordinateSystem, camera.reversedDepth,
  );
  const candidates: ICameraRayCandidate[] = [];
  if (scene.overrideMaterial !== null) return { projection, inverse, frustum, candidates };
  scene.traverseVisible((object: Object3D): void => {
    if (!object.layers.test(camera.layers)) return;
    if (isSprite(object)) {
      if (!object.frustumCulled || frustum.intersectsSprite(object))
        candidates.push({ object, triangles: 0 });
      return;
    }
    if (!isMesh(object)) {
      if ((isLine(object) || isPoints(object)) &&
          (!object.frustumCulled || frustum.intersectsObject(object)))
        candidates.push({ object, triangles: 0 });
      return;
    }
    const raycast: boolean = supportsRay(object, runtimes);
    const stockBounds: boolean = runtimes.some(
      ({ Mesh }: ICameraThreeRuntime): boolean => object.constructor === Mesh,
    ) && hasStockCameraBounds(object, runtimes) &&
      keepsVertices(object.material, runtimes) &&
      !object.geometry.morphAttributes.position?.length;
    if (!stockBounds) {
      candidates.push({ object, triangles: 0 });
      return;
    }
    if (object.frustumCulled && !frustum.intersectsObject(object)) return;
    if (object.geometry.boundingBox === null) object.geometry.computeBoundingBox();
    const local: Box3 | null = object.geometry.boundingBox;
    if (local === null || local.isEmpty()) return;
    const bounds: Box3 = local.clone().applyMatrix4(object.matrixWorld);
    if (!frustum.intersectsBox(bounds)) return;
    const count: number = object.geometry.index?.count ?? object.geometry.getAttribute("position").count;
    candidates.push({
      object, bounds, triangles: Math.ceil(count / 3),
      projected: projectedRectangle(bounds, projection),
      ...(raycast && { mesh: object }),
    });
  });
  return { projection, inverse, frustum, candidates };
}
