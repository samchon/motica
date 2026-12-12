import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalHullFaces,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { WALK_LEG_CAPSULES_IDENTITY } from "./WALK_LEG_CAPSULES_IDENTITY";

/**
 * Prepare one shape for the depths of segment-local points inside it, as the
 * audit reads them: a hull's least distance inside its face planes, read no
 * further once it is no deeper than `floor`; any other shape by the engine's
 * shape distance; zero outside.
 * Parameter shape: The placed segment's profile shape.
 * Returns: The depth in metres of a segment-local point, given the depth
 * below which the caller has no use for it.
 */
export function prepareWalkLegBindingInside(
  shape: IAutoMovieMotionHumanColliders.IPlaced["shapes"][number],
): (local: IAutoMovieVector3, floor: number) => number {
  if (shape.kind !== "hull") {
    const distance: AutoMovieEnginePhysics.SegmentDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(
        WALK_LEG_CAPSULES_IDENTITY,
      );
    return (local: IAutoMovieVector3): number =>
      Math.max(0, -distance(local, local));
  }
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    shape.transform.rotation,
  );
  const hull: IAutoMoviePhysicalHullFaces.IHull = AutoMovieEnginePhysics.physicalShapeHull(
    shape,
  );
  return (local: IAutoMovieVector3, floor: number): number => {
    const point: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(local, shape.transform.position),
    );

    // A point outside the sphere about the hull's vertices lies outside it.
    if (AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(point, hull.centre)) >= hull.radius)
      return 0;
    let depth: number = Infinity;
    for (const f of hull.faces) {
      depth = Math.min(depth, f.offset - AutoMovieEngineVector3.dot(f.normal, point));
      if (depth <= floor) break;
    }
    return Math.max(0, depth);
  };
}
