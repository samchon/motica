import { Box3, MathUtils, Matrix4, Vector4 } from "three";

import type { ICameraPixelRectangle } from "./ICameraPixelRectangle";

/**
 * The delivery rectangle enclosing box corners, with a safe whole-frame
 * fallback.
 */
export function projectedRectangle(bounds: Box3, projection: Matrix4, clip: boolean = true): ICameraPixelRectangle {
  const corner: Vector4 = new Vector4();
  let minX: number = Infinity;
  let minY: number = Infinity;
  let maxX: number = -Infinity;
  let maxY: number = -Infinity;
  for (const x of [bounds.min.x, bounds.max.x])
    for (const y of [bounds.min.y, bounds.max.y])
      for (const z of [bounds.min.z, bounds.max.z]) {
        corner.set(x, y, z, 1).applyMatrix4(projection);
        if (corner.w <= 0) return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
        minX = Math.min(minX, corner.x / corner.w);
        minY = Math.min(minY, corner.y / corner.w);
        maxX = Math.max(maxX, corner.x / corner.w);
        maxY = Math.max(maxY, corner.y / corner.w);
      }
  return clip ? {
    minX: MathUtils.clamp(minX, -1, 1),
    minY: MathUtils.clamp(minY, -1, 1),
    maxX: MathUtils.clamp(maxX, -1, 1),
    maxY: MathUtils.clamp(maxY, -1, 1),
  } : { minX, minY, maxX, maxY };
}
