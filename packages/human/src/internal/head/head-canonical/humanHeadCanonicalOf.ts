import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanEar,
  IAutoMovieHumanHeadCanonical,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanPair,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadCanonicalPrepare } from "./humanHeadCanonicalPrepare";

/**
 * Calibrate the original once, preserving public guides and lower material.
 *
 * @evidence contracts/common.md#principled-implementation Ear attachment datums come from actual unchanged original plates; each scalar member changes only the existing cranial fullness control.
 * @evidence contracts/common.md#clear-and-simple-design Caliper, attachment and tape stages are sequential and the selected part is the sole output mass.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No exception is hidden and no saturated bracket, remembered f1 value or metadata-only source is returned.
 * @evidence contracts/common.md#meaningful-documentation Optional placements retain the lane's calibration-mm semantics; stage times include the actual work in this invocation.
 * @evidence contracts/performance.md#efficient-algorithms One base original and two existing plates precede the bounded tape family solve, without raw loft preparation.
 * @evidence contracts/performance.md#reuse-equivalent-work Every trial borrows the same closed calipers, neck source, placement laws and actual ear datums; Composer retains the returned part itself.
 * @evidence contracts/performance.md#bound-retention-and-release-resources No global registry or cross-person cache is introduced; unselected trial closures end with this call.
 */
export function humanHeadCanonicalOf(
  input: IAutoMovieHumanHeadLayout,
  bottom: number | undefined,
  ears: IAutoMovieHumanPair<IAutoMovieHumanEar>,
  places?: IAutoMovieHumanHeadCanonical.IOfPlaces,
): IAutoMovieResult<IAutoMovieHumanHeadCanonical.IOutput, IAutoMovieGeometryError, null> {
  const prepared = humanHeadCanonicalPrepare(input, bottom, ears, places);
  return prepared.success
    ? { success: true, value: prepared.value.closed() }
    : prepared;
}
