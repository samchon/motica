import type { IAutoMovieVector3 } from "@automovie/interface";

import {
  AutoMovieEngineFootprintEpsilon,
} from "../../space/AutoMovieEngineFootprintEpsilon";
import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import type { IBuiltRouteFloorNearest } from "./IBuiltRouteFloorNearest";
import { isBuiltRouteFloorPointClear } from "./isBuiltRouteFloorPointClear";
import {
  readNearestBuiltRouteFloorEdge,
} from "./readNearestBuiltRouteFloorEdge";

/**
 * The clear plan point beside a connector stop: the stop itself when the
 * disc fits there, otherwise the point one radius from the nearest edge,
 * away from it. A stop on the rim, as a doorway connector's end on a room's
 * wall line or a stair's foot on its flight's rim is, steps in along that
 * edge's inward normal. Null when that point is not clear either, as at a
 * stop tucked into a corner.
 */
export function approachBuiltRouteFloorPoint(
  floor: IBuiltRouteFloor,
  point: IAutoMovieVector3,
): IAutoMovieVector3 | null {
  if (!floor.canFitDisc) return null;
  if (isBuiltRouteFloorPointClear(floor, point)) return point;
  const near: IBuiltRouteFloorNearest = readNearestBuiltRouteFloorEdge(
    floor,
    point,
  );
  const dx: number = near.edge.to.x - near.edge.from.x;
  const dz: number = near.edge.to.z - near.edge.from.z;
  const length: number = Math.hypot(dx, dz);
  // Off the rim, the direction away from the nearest edge point is the inward
  // one, because the caller holds the point on the floor. On the rim, within
  // the slack the ring classifier itself grants, that direction is undefined
  // or points out by a rounding error, so the edge's left normal, which faces
  // the free side, stands in.
  const inside: boolean = near.distance > AutoMovieEngineFootprintEpsilon;
  const nx: number = inside
    ? (point.x - near.point.x) / near.distance
    : -dz / length;
  const nz: number = inside
    ? (point.z - near.point.z) / near.distance
    : dx / length;
  const stand: IAutoMovieVector3 = {
    x: near.point.x + floor.radius * nx,
    y: 0,
    z: near.point.z + floor.radius * nz,
  };
  return isBuiltRouteFloorPointClear(floor, stand) ? stand : null;
}
