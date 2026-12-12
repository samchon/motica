import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadNeckCurvesClose } from "./humanHeadNeckCurvesClose";
import { humanHeadNeckCurvesDefine } from "./humanHeadNeckCurvesDefine";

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
export function humanHeadNeckCurvesOf(
  input: IAutoMovieHumanHeadNeckCurves.IInputs,
  work?: IAutoMovieHumanHeadNeckCurves.IWork,
): IAutoMovieResult<IAutoMovieHumanHeadNeckCurves.IOutput, IAutoMovieGeometryError, null> {
  const defined = humanHeadNeckCurvesDefine(input, work);
  return defined.success ? humanHeadNeckCurvesClose(defined.value, work) : defined;
}
