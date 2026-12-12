import type { IAutoMovieAngleRange } from "@automovie/interface";

/**
 * Clamp a helper's angle on one clinical axis to the axis's range.
 *
 * @param angle Degrees; `null` is the neutral zero and stays `null`.
 * @param range The axis's range; `null` closes the axis and holds it at zero.
 * @returns `angle` itself when it lies in range, else the clamped angle.
 */
export function clampHelperAngle(
  angle: number | null,
  range: IAutoMovieAngleRange | null,
): number | null {
  if (angle === null) return null;
  if (range === null) return angle === 0 ? angle : 0;
  return Math.min(range.max, Math.max(range.min, angle));
}
