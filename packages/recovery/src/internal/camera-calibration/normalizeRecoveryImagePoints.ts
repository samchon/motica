import type {
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryImagePointsNormalization,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Normalize pixel points as Hartley's eight-point algorithm does.
 *
 * A nonempty population is centred, and scaled so its mean Euclidean distance
 * is sqrt(2). The normalization changes the fitting chart, never the source
 * pixels.
 *
 * @param points The matched image points, in pixels.
 * @returns The normalized coordinates and the row-major similarity transform.
 * @see https://users.cecs.anu.edu.au/~hartley/Papers/fundamental/fundamental.pdf
 */
export function normalizeRecoveryImagePoints(
  points: readonly (readonly [number, number])[],
  path: string = "$input.points",
): IAutoMovieResult<IAutoMovieRecoveryImagePointsNormalization.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "A nonempty pixel population admitting a representable similarity transform.",
      reason,
      "Supply distinct matched pixel centres at a representable scale.",
    );
  }
  if (points.length === 0)
    return refuse(points.length, "camera-design: empty point population");
  let cx: number = 0,
    cy: number = 0;
  for (const point of points) {
    cx += point[0];
    cy += point[1];
  }
  cx /= points.length;
  cy /= points.length;
  let distance: number = 0;
  for (const point of points)
    distance += Math.hypot(point[0] - cx, point[1] - cy);
  distance /= points.length;
  const scale: number = Math.SQRT2 / distance;
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (
    distance <= 0 ||
    distance === Infinity ||
    scale <= 0 ||
    scale === Infinity
  )
    return refuse(
      { meanDistance: distance, scale },
      "camera-design: coincident or unrepresentable normalization",
    );
  const normalized: [number, number][] = points.map(
    (point: readonly [number, number]): [number, number] => [
      (point[0] - cx) * scale,
      (point[1] - cy) * scale,
    ],
  );
  const transform: number[] = [
    scale,
    0,
    -scale * cx,
    0,
    scale,
    -scale * cy,
    0,
    0,
    1,
  ];
  if (Math.abs(transform[2]!) === Infinity || Math.abs(transform[5]!) === Infinity)
    return refuse({ centre: [cx, cy], scale }, "camera-design: coincident or unrepresentable normalization");
  return { success: true, value: { points: normalized, transform } };
}
