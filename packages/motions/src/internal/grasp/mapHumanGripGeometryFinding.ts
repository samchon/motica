import type { IAutoMovieGeometryError, IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Locate a grip's geometric finding without losing its source. */
export function mapHumanGripGeometryFinding(
  source: IAutoMovieGeometryError,
  filmTime: number,
  performer: string,
): IAutoMovieMotionError {
  const finding: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance",
    axis: source.path,
    value: source.value,
    reason: source.reason,
    fix: source.fix,
    performer,
    source,
  }, source.location?.filmTime ?? filmTime, source.location?.point, source.severity);
  return { ...finding, expected: source.expected };
}
