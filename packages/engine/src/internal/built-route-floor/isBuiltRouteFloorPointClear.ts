import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import type { IBuiltRouteFloorEdge } from "./IBuiltRouteFloorEdge";
import { allNearbyBuiltRouteFloorEdges } from "./allNearbyBuiltRouteFloorEdges";
import { holdsBuiltRouteFloorPoint } from "./holdsBuiltRouteFloorPoint";

/**
 * Can the disc stand at the plan point?
 */
export function isBuiltRouteFloorPointClear(floor: IBuiltRouteFloor, point: IAutoMovieVector3): boolean {
  if (!floor.canFitDisc || !holdsBuiltRouteFloorPoint(floor, point)) return false;
  return allNearbyBuiltRouteFloorEdges(floor, point, point, (edge: IBuiltRouteFloorEdge): boolean => {
    const near: IAutoMovieVector3 =
      edge.closest(point);
    return Math.hypot(near.x - point.x, near.z - point.z) >= floor.minimumClearance;
  });
}
