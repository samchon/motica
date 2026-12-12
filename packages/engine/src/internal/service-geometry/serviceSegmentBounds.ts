import type {
  IAutoMovieConstraintError,
  IAutoMoviePropBox,
  IAutoMovieResult,
  IAutoMovieServiceSegment,
  IAutoMovieVector3,
} from "@automovie/interface";

/** Enclose a service route with one radius-padded box. */
export function serviceSegmentBounds(
  segment: IAutoMovieServiceSegment,
): IAutoMovieResult<IAutoMoviePropBox, IAutoMovieConstraintError, null> {
  const first: IAutoMovieVector3 | undefined = segment.route[0];
  if (first === undefined)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "range",
        severity: "error",
        path: "$service.segment.route",
        value: segment.route,
        expected: "At least one point to bound.",
        reason: `service segment "${segment.id}" has no route to take a bound from`,
        fix: "Supply the points of the service segment's route.",
      }],
    };
  const min: IAutoMovieVector3 = {
    x: first.x,
    y: first.y,
    z: first.z,
  };
  const max: IAutoMovieVector3 = {
    x: first.x,
    y: first.y,
    z: first.z,
  };
  for (const point of segment.route)
    for (const axis of ["x", "y", "z"] as const) {
      min[axis] = Math.min(min[axis], point[axis]);
      max[axis] = Math.max(max[axis], point[axis]);
    }
  return {
    success: true,
    value: {
      min: {
        x: min.x - segment.radius,
        y: min.y - segment.radius,
        z: min.z - segment.radius,
      },
      max: {
        x: max.x + segment.radius,
        y: max.y + segment.radius,
        z: max.z + segment.radius,
      },
    },
  };
}
