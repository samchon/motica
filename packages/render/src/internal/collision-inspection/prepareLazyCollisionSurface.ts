import * as THREE from "three";

import type { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import type { ICollisionSurfaceBudget } from "./ICollisionSurfaceBudget";
import type { ICollisionTopology } from "./ICollisionTopology";
import { prepareLazyPosedCollisionSurface } from "./prepareLazyPosedCollisionSurface";

/**
 * Pose a surface once, on first use, within the shared vertex allowance.
 *
 * @param budget Posed vertices available on first read.
 * @param topology The drawn triangles to pose.
 * @param pose World position of one rest vertex.
 * @param error Pose error in world metres, read after vertex admission.
 * @param labels Owner label of each vertex, such as its dominant skin joint.
 * @param admitted An exact bound already charged this posed buffer.
 * @returns A memoized reader of the posed surface.
 */
export function prepareLazyCollisionSurface(
  budget: ICollisionSurfaceBudget,
  topology: ICollisionTopology,
  pose: (vertex: number, target: THREE.Vector3) => THREE.Vector3,
  error: number | (() => number) = 0,
  labels?: (vertex: number) => string | undefined,
  admitted: boolean = false,
): AutoMovieRenderInspectionGeometry.IPartSurface["read"] {
  return prepareLazyPosedCollisionSurface(
    budget,
    topology,
    () => ({ pose, error: typeof error === "number" ? error : error() }),
    labels,
    admitted,
  );
}
