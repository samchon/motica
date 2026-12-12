import * as THREE from "three";

import { FOUR_PI } from "./FOUR_PI";
import type { ICollisionDepth } from "./ICollisionDepth";
import type { IHierarchy } from "./IHierarchy";
import type { INearestSurfaceTriangle } from "./INearestSurfaceTriangle";
import type { IPosedSurface } from "./IPosedSurface";
import { POSED_TRIANGLES } from "./POSED_TRIANGLES";
import { nearestSurfaceTriangle } from "./nearestSurfaceTriangle";
import { prepareTriangleAngle } from "./prepareTriangleAngle";
import { readCollisionRayWinding } from "./readCollisionRayWinding";

/**
 * Signed distance to a closed drawn surface. An exact directed cycle can
 * substitute its integer ray degree for the generalized winding sum, and a
 * posed triangle hierarchy answers nearest-triangle distance via nearest-first
 * branch-and-bound traversal. When `outsideCutoff` is true, a point whose
 * exact ray degree is zero and whose nearest triangle is strictly beyond
 * `surface.error` returns a positive separation immediately without computing
 * its exact exterior distance.
 */
export function closedDistance(
  surface: IPosedSurface,
  point: THREE.Vector3,
  outsideCutoff: boolean = false,
): ICollisionDepth {
  const hierarchy: IHierarchy | undefined = surface[POSED_TRIANGLES]?.();
  const degree: number | undefined = readCollisionRayWinding(surface, point);
  const { triangles, values } = surface;

  if (hierarchy !== undefined) {
    const cutoff: boolean = degree === 0 && outsideCutoff;
    const found: INearestSurfaceTriangle = nearestSurfaceTriangle(
      surface,
      hierarchy,
      point,
      cutoff ? surface.error * surface.error : undefined,
    );
    if (cutoff && found.owner < 0)
      return { separation: surface.error > 0 ? surface.error : Number.MIN_VALUE };
    const nearest: number = found.nearest;
    const owner: number = found.owner;
    let inside: boolean;
    if (
      degree !== undefined &&
      nearest > surface.error &&
      nearest !== Infinity
    )
      inside = Math.abs(degree) > 0.5;
    else {
      const nearAngle: ReturnType<typeof prepareTriangleAngle> = prepareTriangleAngle(point);
      let solidAngle: number = 0;
      for (let i: number = 0; i < triangles.length; i += 3)
        solidAngle += nearAngle(
          values[triangles[i]!]!,
          values[triangles[i + 1]!]!,
          values[triangles[i + 2]!]!,
        );
      inside = Math.abs(solidAngle / FOUR_PI) > 0.5;
    }
    const joint: string | undefined =
      owner < 0 ? undefined : surface.label?.(owner);
    return {
      separation: inside ? -nearest : nearest,
      ...(joint === undefined ? {} : { joint }),
    };
  }

  const angle: ReturnType<typeof prepareTriangleAngle> | undefined =
    degree === undefined ? prepareTriangleAngle(point) : undefined;
  const triangle: THREE.Triangle = new THREE.Triangle();
  const closest: THREE.Vector3 = new THREE.Vector3();
  let solidAngle: number = 0;
  let nearest: number = Infinity;
  let owner: number = -1;
  for (let i: number = 0; i < triangles.length; i += 3) {
    const pa: THREE.Vector3 = values[triangles[i]!]!;
    const pb: THREE.Vector3 = values[triangles[i + 1]!]!;
    const pc: THREE.Vector3 = values[triangles[i + 2]!]!;
    if (angle !== undefined) solidAngle += angle(pa, pb, pc);
    triangle.set(pa, pb, pc);
    const gap: number = triangle
      .closestPointToPoint(point, closest)
      .distanceTo(point);
    if (gap < nearest) {
      nearest = gap;
      owner = triangles[i]!;
    }
  }
  let inside: boolean;
  if (
    degree !== undefined &&
    nearest > surface.error &&
    // Infinity: no triangle was measured, so there is no winding to read.
    nearest !== Infinity
  )
    inside = Math.abs(degree) > 0.5;
  else {
    // Near a surface retain the original floating winding, including the
    // sign of a zero-distance witness. The nearest projection is already done.
    if (angle === undefined) {
      const nearAngle: ReturnType<typeof prepareTriangleAngle> = prepareTriangleAngle(point);
      for (let i: number = 0; i < triangles.length; i += 3)
        solidAngle += nearAngle(
          values[triangles[i]!]!,
          values[triangles[i + 1]!]!,
          values[triangles[i + 2]!]!,
        );
    }
    inside = Math.abs(solidAngle / FOUR_PI) > 0.5;
  }
  const joint: string | undefined =
    owner < 0 ? undefined : surface.label?.(owner);
  return {
    separation: inside ? -nearest : nearest,
    ...(joint === undefined ? {} : { joint }),
  };
}
