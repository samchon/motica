import type { IAutoMovieConstructionProfile } from "@automovie/interface";

/**
 * Whether a restriction stays inside its original interval.
 *
 * It keeps the original parameter support without extending ownership.
 */
export function createConstructionProfileInside(
  value: IAutoMovieConstructionProfile.IInterval,
  owner: IAutoMovieConstructionProfile.IInterval,
): boolean {
  return value.start >= owner.start && value.end <= owner.end;
}
