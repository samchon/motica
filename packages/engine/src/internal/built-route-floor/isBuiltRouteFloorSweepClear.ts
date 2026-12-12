import type { IAutoMovieVector3 } from "@automovie/interface";

import {
  closestSegmentDistanceSquared,
} from "../segment-geometry/closestSegmentDistanceSquared/closestSegmentDistanceSquared";
import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import type { IBuiltRouteFloorEdge } from "./IBuiltRouteFloorEdge";
import { allNearbyBuiltRouteFloorEdges } from "./allNearbyBuiltRouteFloorEdges";

/**
 * Can the disc slide from one clear plan point to another?
 */
export function isBuiltRouteFloorSweepClear(
  floor: IBuiltRouteFloor,
  a: IAutoMovieVector3,
  b: IAutoMovieVector3,
): boolean {
  if (!floor.canFitDisc) return false;
  const least: number = floor.minimumClearance;
  return allNearbyBuiltRouteFloorEdges(
    floor,
    a,
    b,
    (edge: IBuiltRouteFloorEdge): boolean =>
      closestSegmentDistanceSquared(a, b, edge.from, edge.to) >=
      least * least,
  );
}
