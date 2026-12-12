import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanEar,
  IAutoMovieHumanHeadCanonical,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanPair,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadCanonicalOf } from "../internal/head/head-canonical/humanHeadCanonicalOf";
import { humanHeadCanonicalPrepare } from "../internal/head/head-canonical/humanHeadCanonicalPrepare";

/**
 * One canonical original closes calipers and its actual brow-seat tape.
 *
 * @evidence contracts/common.md#principled-implementation Uses the existing actual posterior caliper solve, unchanged ear attachment originals and native-source tape closure before publishing the selected mass.
 * @evidence contracts/common.md#clear-and-simple-design One invocation owns the original family, selected part, witness and separate mechanism timings.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No cached personal coefficient, proxy tape, substitute lower head, failed-source fallback or post-fit deformation closes the input.
 * @evidence contracts/common.md#meaningful-documentation The existing G brow seat is an adopted placement convention, not an independently measured individual brow datum or a global-path certificate.
 * @evidence contracts/performance.md#efficient-algorithms One caliper solve and one bounded actual tape solve precede regional authoring; neither constructs a loft.
 * @evidence contracts/performance.md#reuse-equivalent-work The returned actual selected part is consumed directly by Composer, its raw supplier and source leaves, without reconstruction.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Trial sources are synchronous and call-owned; only the selected original and fixed-size witness/timings escape.
 */
export namespace AutoMovieHumanHeadCanonical {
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
  export function of(
    input: IAutoMovieHumanHeadLayout,
    bottom: number | undefined,
    ears: IAutoMovieHumanPair<IAutoMovieHumanEar>,
    places?: IAutoMovieHumanHeadCanonical.IOfPlaces,
  ): IAutoMovieResult<IAutoMovieHumanHeadCanonical.IOutput, IAutoMovieGeometryError, null> {
    return humanHeadCanonicalOf(input, bottom, ears, places);
  }

  /**
   * Prepare the shared family without forcing an unused upper tape solve.
   *
   * @evidence contracts/common.md#principled-implementation Calipers and original guides precede the independent cranial fullness choice; the existing lower restriction is invariant across that family.
   * @evidence contracts/common.md#clear-and-simple-design A call-owned lower supplier and full-source supplier share one immutable family.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Neither guides nor lower adapter are presented as a closed complete head, and an upper failure remains an original error.
   * @evidence contracts/common.md#meaningful-documentation Full head/top/raw requests must consume closed(); lower-only records can use the preserved layout, axis and explicit interval.
   * @evidence contracts/performance.md#efficient-algorithms Only caliper and original-guide preparations run eagerly; bounded upper closure and lower loft run on their respective explicit first demands.
   * @evidence contracts/performance.md#reuse-equivalent-work Both suppliers borrow the same base source and placement laws and retain only their actual requested results.
   * @evidence contracts/performance.md#bound-retention-and-release-resources All retained objects belong to this preparation; no global source or person cache is introduced.
   */
  export function prepare(
    input: IAutoMovieHumanHeadLayout,
    bottom: number | undefined,
    ears: IAutoMovieHumanPair<IAutoMovieHumanEar>,
    places?: IAutoMovieHumanHeadCanonical.IOfPlaces,
  ): IAutoMovieResult<IAutoMovieHumanHeadCanonical.IPrepared, IAutoMovieGeometryError, null> {
    return humanHeadCanonicalPrepare(input, bottom, ears, places);
  }
}
