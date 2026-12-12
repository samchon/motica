import { AutoMovieEngineSpace } from "@automovie/engine";
import type {
  AutoMovieRingPlacement,
  IAutoMovieArchetypeError,
  IAutoMovieFootprint,
  IAutoMovieFootprintRing,
  IAutoMovieHeightRule,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { ITerrainGradePath } from "./ITerrainGradePath";
import { fitTerrainRouteStrip } from "./fitTerrainRouteStrip";
import { measureTerrainRouteGrade } from "./measureTerrainRouteGrade";
import { prepareTerrainRimDistance } from "./prepareTerrainRimDistance";

/**
 * Check a named route against the accepted support surface.
 *
 * @param path Resolved world-metre waypoints, fixed heights and optional slope
 *   limit.
 * @param footprint Closed rectangular parcel with its excluded hole rings.
 * @param rule World height authority retained for staging and rendering.
 * @returns Admission or the waypoint, width or slope that cannot use the
 *   terrain.
 */
export function admitTerrainRoute(
  path: ITerrainGradePath,
  footprint: IAutoMovieFootprint,
  rule: IAutoMovieHeightRule,
): IAutoMovieResult<null, IAutoMovieArchetypeError> {
  const obstructions: IAutoMovieVector3[][] = footprint.holes.flatMap(
    (outer: IAutoMovieFootprintRing): IAutoMovieVector3[][] =>
      AutoMovieEngineSpace.footprintConvexPieces({ outer, holes: [] }),
  );
  const contains: (x: number, z: number) => boolean =
    AutoMovieEngineSpace.prepareFootprintContains(footprint);
  const height: (x: number, z: number) => number =
    AutoMovieEngineSpace.prepareSurfaceHeightAt({ height: rule });
  const outerRim: (point: IAutoMovieVector3) => number =
    prepareTerrainRimDistance(footprint.outer);
  const holeRims: ((point: IAutoMovieVector3) => number)[] =
    footprint.holes.map(prepareTerrainRimDistance);
  const outerPlacement: (x: number, z: number) => AutoMovieRingPlacement =
    AutoMovieEngineSpace.prepareFootprintRingPlacement(footprint.outer);
  for (const [index, point] of path.points.entries()) {
    if (!contains(point.x, point.z))
      return refuse(`waypoints[${index}]`, point,
        `Terrain path "${path.id}" waypoint ${index} is outside parcel land.`,
        "Move the waypoint onto the parcel's usable land.", point,
      );
    const value: number = height(point.x, point.z);
    if (
      path.fixed[index] &&
      Math.abs(value - point.y) >
        8 * Number.EPSILON * Math.max(1, Math.abs(point.y))
    )
      return refuse(`waypoints[${index}].height`, point.y,
        `Terrain path "${path.id}" waypoint ${index} needs height ${point.y} m but its shared ground is ${value} m.`,
        "Match the fixed height to the shared ground or change the grading.", point,
      );
    if (index > 0 && index + 1 < path.points.length) {
      if (
        outerRim(point) < path.radius ||
        holeRims.some(
          (rim: (point: IAutoMovieVector3) => number): boolean =>
            rim(point) < path.radius,
        )
      )
        return refuse(`turns[${index}].width`, path.radius * 2,
          `Terrain path "${path.id}" turn ${index} cannot fit its ${path.radius * 2} m width on parcel land.`,
          "Move the turn or reduce its width.", point,
        );
    }
  }
  for (const [index, segment] of path.segments.entries()) {
    if (
      !fitTerrainRouteStrip(segment, path.radius, outerPlacement, obstructions)
    )
      return refuse(`segments[${index}].width`, path.radius * 2,
        `Terrain path "${path.id}" segment ${index} cannot fit its ${path.radius * 2} m width on parcel land.`,
        "Move the segment or reduce its width.",
      );
    if (path.maxSlope !== undefined) {
      const grade: number = measureTerrainRouteGrade(segment, rule, height);
      if (grade - path.maxSlope > 32 * Number.EPSILON * Math.max(1, grade))
        return refuse(`segments[${index}].slope`, grade,
          `Terrain path "${path.id}" segment ${index} grades to ${grade}, above its limit ${path.maxSlope}.`,
          "Extend the segment or reduce its rise.",
        );
    }
  }
  return { success: true, value: null };

  function refuse(
    axis: string,
    value: unknown,
    reason: string,
    fix: string,
    point?: IAutoMovieVector3,
  ): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
    return refuseArchetypeOperation({
      kind: "site", archetype: path.id, axis, value, reason, fix,
      ...(point === undefined ? {} : { location: { point } }),
    });
  }
}
