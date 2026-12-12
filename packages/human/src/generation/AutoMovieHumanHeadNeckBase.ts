import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckBase,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieResult,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { humanHeadNeckBaseCreate } from "../internal/head/head-neck-base/humanHeadNeckBaseCreate";

/** Explicit positive-radius selection of one shared named-height neck family. */
export namespace AutoMovieHumanHeadNeckBase {
  /**
   * Each trial owns its actual side phase, height partition and complete
   * original GL8 K/2K integral. This family has no asserted convexity or
   * monotonicity in radius. A bounded interior search selects an observed
   * finite sign bracket; Illinois then retains that bracket. Failure to find
   * one is a search refusal, not a proof that no admissible root exists. The
   * selected numeric declarations must meet the original 128eps residual.
   *
   * @evidence contracts/common.md#principled-implementation Selects a positive original-radius branch using exact scalar-basis reach inequalities, actual full trial integrals and the existing bracketed Illinois owner; no convexity of the changed path is assumed.
   * @evidence contracts/common.md#clear-and-simple-design Scalar definitions, complete trial evaluation and bounded branch selection have separate owners; the output is the selected actual numeric source.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not move public heights/tapes, choose a phase from the tape residual, clamp values, fit samples or replace refusal with a prior source.
   * @evidence contracts/common.md#meaningful-documentation Distinguishes finite search exhaustion, positive native reach, computed residual and named-polygon necessity from anatomical validity or global root absence.
   * @evidence contracts/performance.md#efficient-algorithms One initial trial, at most128 additional interior samples and64 Illinois iterations request bounded engine quadrature; domain inequalities read a fixed number of original scalar values.
   * @evidence contracts/performance.md#reuse-equivalent-work Shares immutable scalar bases/centre and exact-theta native data on unchanged fixed intervals; the trial Map reuses only the identical radius's complete numeric phase/partition result.
   * @evidence contracts/performance.md#bound-retention-and-release-resources The bounded call-local Map retains small numeric declarations and measurements, never quadrature populations, callbacks, meshes or global resources.
   */
  export function create(
    input: IAutoMovieHumanHeadNeckCurves.IInputs,
    template: IAutoMovieViewSection.ISection,
    extents: IAutoMovieHumanHeadNeckCurves.ISupportExtents,
    first: number,
    lower: number,
    upper: number,
    work?: IAutoMovieHumanHeadNeckCurves.IWork,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckBase.IOutput, IAutoMovieGeometryError, null> {
    return humanHeadNeckBaseCreate(
      input,
      template,
      extents,
      first,
      lower,
      upper,
      work,
    );
  }
}
