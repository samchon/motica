import type {
  IAutoMovieHelperBone,
  IAutoMovieHelperClosure,
  IAutoMovieHelperPose,
} from "@automovie/interface";

import { findLastHelperPose } from "./findLastHelperPose";

/**
 * Prepare the stop of helpers that close a fissure in pairs, as the upper and
 * lower lids close the eye, where their margins meet.
 *
 * For each helper with a `closure`, its closing turn is its angle on the
 * closure's axis and the opposite's is the negation of the opposite's angle
 * there, a null angle or an absent pose read as zero. When the two sum past
 * `contact`, the turns that close give back the excess in proportion to their
 * own closing: two closing turns are scaled by `contact` over their sum, and
 * a lone closing turn stops `contact` from the other's opening. The margins
 * then meet where both turns carried them and never cross. Read it on the
 * helpers already clamped to their ranges.
 *
 * @param helpers The skeleton's helpers.
 * @returns The stop of a pose's helpers, returning the array itself when no
 *   pair passes its contact, else a copy; `null` when no helper declares a
 *   closure.
 */
export function prepareCloseHelpers(
  helpers: readonly IAutoMovieHelperBone[],
): ((placed: IAutoMovieHelperPose[]) => IAutoMovieHelperPose[]) | null {
  const closers: IAutoMovieHelperBone[] = helpers.filter(
    (helper: IAutoMovieHelperBone): boolean =>
      helper.closure !== undefined && helper.closure !== null,
  );
  if (closers.length === 0) return null;
  return (placed: IAutoMovieHelperPose[]): IAutoMovieHelperPose[] => {
    let closed: IAutoMovieHelperPose[] = placed;
    for (const helper of closers) {
      const closure: IAutoMovieHelperClosure = helper.closure!;
      const i: number = findLastHelperPose(closed, helper.bone);
      const j: number = findLastHelperPose(closed, closure.opposite);
      const own: number = i < 0 ? 0 : (closed[i]![closure.axis] ?? 0);
      const opposite: number = j < 0 ? 0 : -(closed[j]![closure.axis] ?? 0);
      const excess: number = own + opposite - closure.contact;
      if (!(excess > 0)) continue;
      const ownShare: number = Math.max(own, 0);
      const oppositeShare: number = Math.max(opposite, 0);
      const closing: number = ownShare + oppositeShare;
      if (closed === placed) closed = [...placed];
      if (ownShare > 0)
        closed[i] = {
          ...closed[i]!,
          [closure.axis]: own - (excess * ownShare) / closing,
        };
      if (oppositeShare > 0)
        closed[j] = {
          ...closed[j]!,
          [closure.axis]: -(opposite - (excess * oppositeShare) / closing),
        };
    }
    return closed;
  };
}
