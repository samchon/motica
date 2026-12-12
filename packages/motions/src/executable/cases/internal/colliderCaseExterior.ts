import {
  AutoMovieEngineVector3,
  type AutoMovieEnginePhysics,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

/** A compound hull face belongs to the exterior when its outward side is open. */
export function colliderCaseExterior(
  distances: readonly (AutoMovieEnginePhysics.SegmentDistance | undefined)[],
  source: number,
  point: IAutoMovieVector3,
  normal: IAutoMovieVector3,
  precision: number,
): boolean {
  const outside: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(point, normal, precision);
  const roundoff: number = 32 * Number.EPSILON *
    Math.max(1, Math.abs(point.x), Math.abs(point.y), Math.abs(point.z));
  return !distances.some(
    (distance, index): boolean => index !== source && distance !== undefined &&
      distance(point, point) <= roundoff &&
      distance(outside, outside) < 0,
  );
}
