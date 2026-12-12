import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadNeckCurvesClose } from "../internal/head/head-neck-curves/humanHeadNeckCurvesClose";
import { humanHeadNeckCurvesDefine } from "../internal/head/head-neck-curves/humanHeadNeckCurvesDefine";
import { humanHeadNeckCurvesOf } from "../internal/head/head-neck-curves/humanHeadNeckCurvesOf";

/**
 * Original lower-head curves for two distinct neck measurements. The retained
 * mean height is an axis-plane centre proxy and the retained posterior skin
 * secant supplies a pose slope, not a measured neck axis. A constant
 * conic-template band closes the axis-normal tape. A separate named-height
 * path lies on the same homothetic native-conic source below it. The adopted
 * affine axis continues below the unchanged normal band. Base front X follows
 * the explicitly closed common radius family, rather than a whole-section
 * maximum relabelled as a midsagittal jugular notch. Neither choice identifies
 * the palpated thyroid point or taut tape contact.
 *
 * @evidence contracts/common.md#principled-implementation Declares original shared-jet radius and physical-station origin curves, then measures their actual composed three-dimensional base derivative through the engine's source-length owner.
 * @evidence contracts/common.md#clear-and-simple-design One radius, one origin and one named-height path supply the actual mass author and both measurement readers; no independent neck skin or floating target tape is constructed.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Contains no Human quadrature, fitted cubic, reference measurement, person branch, finite-difference jet or anatomical-site relabelling.
 * @evidence contracts/common.md#meaningful-documentation Distinguishes retained site/pose proxies, the constant template, dependent front point and affine axis from original declarations, numerical observation and unverified final loft/anatomical contact.
 * @evidence contracts/performance.md#efficient-algorithms Normal trials retain their bounded solve. Base selection uses one initial trial, at most128 additional interior samples and64 Illinois steps; every trial measures its own side phase and height partition with bounded engine quadrature, without a convexity or monotonicity assertion.
 * @evidence contracts/performance.md#reuse-equivalent-work Radius knot bases and the common axis precede trials; only identical-radius complete numeric trials are reused. Trial-dependent height, phase and quadrature facts are not reused across radii; the selected measured declaration itself supplies residual admission.
 * @evidence contracts/performance.md#bound-retention-and-release-resources All preparations and trial callbacks are call-owned; the result retains only original numeric declarations and small measurement metadata.
 */
export namespace AutoMovieHumanHeadNeckCurves {
  /**
   * Author a generalized-cylinder band and its named-height base path.
   * Constant radius and affine origin hold as functions, through explicit
   * shared jets in their respective root and physical-station parameters. Its
   * scalar radius is affine in the lower radius and the axis is fixed. The side
   * AP-plane inverse, height spans and integral partition depend on that same
   * trial, so the complete world derivative is not declared affine or convex in
   * radius. Only an actually sampled finite continuous opposite-sign bracket
   * selects a branch; exhaustion is not impossibility. C7 must lie inside the
   * constant band so its existing posterior X and public height remain the same
   * point. The final positive radius and computed target residual are admitted
   * separately from K/K2 accuracy.
   *
   * @evidence contracts/common.md#principled-implementation Retains the mean origin X and posterior C7 point, then solves the independent anterior support on the actual conic's normal-plane metric. A circle-equivalent lateral scale is an explicit shape convention, not a circularity claim. The same conic polar source and original lower scale/origin give the base path's full world derivative.
   * @evidence contracts/common.md#clear-and-simple-design Returns the original declarations that the mass must consume, not a sampled replacement or an unrelated measurement curve.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Refuses an incompatible finite band or missing selected root bracket; it never shifts a public height, changes the retained slope or calls a failed branch globally impossible.
   * @evidence contracts/common.md#meaningful-documentation States calibration units, anatomical versus generating assumptions, trial-dependent side/height ownership and numerical measurement limits.
   * @evidence contracts/performance.md#efficient-algorithms Normal trials use the existing native metric quadrature twice. One initial base trial, at most128 additional interior samples and64 Illinois steps each retain four GL8 panels per actual refinement piece plus its doubled observation; no head, loft or figure is rebuilt.
   * @evidence contracts/performance.md#reuse-equivalent-work Reuses the admitted normal template, invariant prepared centre and original radius knot bases. Each radius owns its actual side inverse, height and partition; an identical complete trial is reused without claiming cross-radius equivalence.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns caller-owned declarations and scalar metadata; no prepared source or callback is retained globally.
   */
  export function of(
    input: IAutoMovieHumanHeadNeckCurves.IInputs,
    work?: IAutoMovieHumanHeadNeckCurves.IWork,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckCurves.IOutput, IAutoMovieGeometryError, null> {
    return humanHeadNeckCurvesOf(input, work);
  }

  /**
   * Prepare only the independently determined normal band; lower-radius closure
   * is a separate request.
   */
  export function define(
    input: IAutoMovieHumanHeadNeckCurves.IInputs,
    work?: IAutoMovieHumanHeadNeckCurves.IWork,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckCurves.IDefinition, IAutoMovieGeometryError, null> {
    return humanHeadNeckCurvesDefine(input, work);
  }

  /**
   * Close the unresolved lower-radius family, preserving refusal without
   * replacing the available normal original.
   */
  export function close(
    definition: IAutoMovieHumanHeadNeckCurves.IDefinition,
    work?: IAutoMovieHumanHeadNeckCurves.IWork,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckCurves.IOutput, IAutoMovieGeometryError, null> {
    return humanHeadNeckCurvesClose(definition, work);
  }
}
