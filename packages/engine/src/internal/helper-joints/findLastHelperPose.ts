import type {
  AutoMovieSkinHelperBone,
  IAutoMovieHelperPose,
} from "@automovie/interface";

/**
 * The index of a helper's last pose among a pose's helpers, the one that
 * takes effect when a helper repeats.
 *
 * @param helpers The pose's helpers.
 * @param bone The helper to find.
 * @returns Its last index, or `-1` when it has none.
 */
export function findLastHelperPose(
  helpers: readonly IAutoMovieHelperPose[],
  bone: AutoMovieSkinHelperBone,
): number {
  let place: number = helpers.length - 1;
  while (place >= 0 && helpers[place]!.bone !== bone) --place;
  return place;
}
