import type {
  IAutoMovieHelperFollowTerm,
  IAutoMovieJointPose,
} from "@automovie/interface";

/**
 * The angle a follow term adds to its helper: the source bone's angle on the
 * term's source axis times the share its sign selects.
 *
 * @param term The follow term.
 * @param source The source bone's pose; absent or a null angle reads as zero.
 * @returns Degrees on the term's helper axis.
 */
export function shareOfFollowTerm(
  term: IAutoMovieHelperFollowTerm,
  source: IAutoMovieJointPose | undefined,
): number {
  const angle: number = source?.[term.from] ?? 0;
  return angle === 0 ? 0 : angle * (angle > 0 ? term.positive : term.negative);
}
