import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckBaseTrial,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanHeadNeckScalars,
  IAutoMovieResult,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { humanHeadNeckBaseTrialCreate } from "../internal/head/head-neck-base-trial/humanHeadNeckBaseTrialCreate";
import { humanHeadNeckBaseTrialPrepareNative } from "../internal/head/head-neck-base-trial/humanHeadNeckBaseTrialPrepareNative";

/** A complete radius-dependent original neck trial, before any emitted curve or loft. */
export namespace AutoMovieHumanHeadNeckBaseTrial {
  /**
   * Reuse only identical binary64 theta readings of this immutable template.
   * Fixed native-piece intervals use the engine's unchanged K/2K nodes;
   * variable height/site/preimage intervals are evaluated without retention.
   * No world radius, station, height, side phase or frame enters this map.
   * Its size is bounded by the fixed source-piece intervals' GL8 K=4/8 nodes,
   * and it is released with this one base solve.
   */
  export function prepareNative(
    template: IAutoMovieViewSection.ISection,
    work?: IAutoMovieHumanHeadNeckCurves.IWork,
  ): IAutoMovieHumanHeadNeckBaseTrial.IPolar {
    return humanHeadNeckBaseTrialPrepareNative(template, work);
  }

  /**
   * ISO 8559-1 3.1.7 identifies an anterior trapezius border, not a fixed
   * polar angle. IEEE's 2021 Landmarking for Product Development report,
   * Table 5 and section 4.21, uses an AP-depth quarter as a manual starting
   * location together with greatest width and the neck/shoulder inflection.
   * Here the posterior quarter-depth plane is a declared caliper proxy;
   * its posterior orientation is an authoring choice, not the report's
   * specified direction or a measured clinical landmark. Actual greatest
   * width, ridge anatomy and whole path still require observation.
   * The plane intersects this same native family at the public side height.
   * No f1 tape residual, reference coordinate or finished curve chooses it.
   *
   * @evidence contracts/common.md#principled-implementation Intersects a declared AP plane with the same original native section, authors that trial's height spans, and measures their full physical derivative through the existing engine GL8 owner.
   * @evidence contracts/common.md#clear-and-simple-design One trial returns its radius, shared centre, height, actual named points and integral; no emitted geometry or second neck source supplies them.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Retains native inverse/admission, actual scalar jets and original parameters without a reference fit, finite difference, forced phase, altered target or failed-source fallback.
   * @evidence contracts/common.md#meaningful-documentation Separates the report's starting-location guidance, the chosen posterior orientation and unverified clinical width/inflection correspondence; numerical readings are not tape-contact certificates.
   * @evidence contracts/performance.md#efficient-algorithms One bounded native inverse and at most60 preimage steps per crossed scalar knot precede fixed engine K/2K quadrature on actual native-piece, height-span and radius-preimage boundaries.
   * @evidence contracts/performance.md#reuse-equivalent-work Reuses the caller's admitted template and prepared invariant centre, preparing radius and height once for this trial; only exact-theta native data on unchanged fixed intervals can be reused, while varying phase/height/world data never crosses radius trials.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Preparations and callbacks end with the synchronous measurement; only numeric declarations, four points and small integral metadata return.
   */
  export function create(
    input: IAutoMovieHumanHeadNeckCurves.IInputs,
    family: IAutoMovieHumanHeadNeckScalars.IOutput,
    template: IAutoMovieViewSection.ISection,
    extents: IAutoMovieHumanHeadNeckCurves.ISupportExtents,
    base: number,
    work?: IAutoMovieHumanHeadNeckCurves.IWork,
    sharedPolar?: IAutoMovieHumanHeadNeckBaseTrial.IPolar,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckBaseTrial.IOutput, IAutoMovieGeometryError, null> {
    return humanHeadNeckBaseTrialCreate(
      input,
      family,
      template,
      extents,
      base,
      work,
      sharedPolar,
    );
  }
}
