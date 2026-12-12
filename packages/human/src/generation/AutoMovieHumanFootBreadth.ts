import type {
  IAutoMovieHumanFootBreadth,
  IAutoMovieHumanFootPart,
  IAutoMovieHumanToePart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanFootBreadthMeasure } from "../internal/foot/foot-breadth/humanFootBreadthMeasure";

/**
 * Across support of the actual foot-plus-toe source in its metatarsal region.
 * Fixed up/across planes and explicitly affine horizontal projections reduce each side
 * guide's projection to a constant plus slope*s + scale*edge(s). The engine
 * owns critical candidates, including the both-pole angle's sine term.
 * These binary64 observations are not an interval certificate or a claim
 * about a final loft, join, tape or skeletal foot.
 *
 * @evidence contracts/common.md#principled-implementation Reads the exact production source declarations and the shared scalar support owner in the public foot-axis measuring frame.
 * @evidence contracts/common.md#clear-and-simple-design One regional support reading supplies the coupled across scale without changing source length, height or parameter.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No sampled maximum, fitted residual, inferred affine approximation, point clamp or final mesh supplies the normalization.
 * @evidence contracts/common.md#meaningful-documentation States fixed-plane and explicit affine premises, numerical root scope and absence of final-surface certification.
 * @evidence contracts/performance.md#efficient-algorithms Prepares two scalar sides per fixed-size part; critical work belongs to the engine's bounded source-span solver rather than dense figure sampling.
 * @evidence contracts/performance.md#reuse-equivalent-work Each actual axis and side source is prepared once per measurement and reused for its candidate readings.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Only call-owned source preparations and two extreme readings survive; no global cache or realized geometry is retained.
 */
export namespace AutoMovieHumanFootBreadth {
  /**
   * Read the host and all toes over the same closed foot-along region.
   *
   * @evidence contracts/common.md#principled-implementation Measures original production outlines with the engine's affine-plus-scalar critical candidates and reads each candidate through the actual frame and scalar owner.
   * @evidence contracts/common.md#clear-and-simple-design Returns two source owners or the first failed measuring premise; no section or loft is needed.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Requires authored two-endpoint horizontal affine projections, level measuring directions, fixed transverse planes and a positive span; arbitrary valid Y contributes zero to those projections and is not falsely assigned a zero derivative.
   * @evidence contracts/common.md#meaningful-documentation Defines the regional union, source failure behavior and binary64 critical-candidate limitation.
   * @evidence contracts/performance.md#efficient-algorithms Visits the fixed host-plus-five-toe inventory once, preparing each axis and two source sides once before shared critical queries.
   * @evidence contracts/performance.md#reuse-equivalent-work Uses the supplied final host preparation and each pure toe definition, reusing actual axes and complete side originals for all support candidates.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns only two extreme points or a failure string, without persistent state or skin data.
   */
  export function measure(
    foot: IAutoMovieHumanFootPart.IInput,
    toes: readonly IAutoMovieHumanToePart.IInput[],
    definition?: IAutoMovieHumanFootBreadth.IDefinition,
  ): IAutoMovieResult<IAutoMovieHumanFootBreadth.ISupport, IAutoMovieGeometryError, null> {
    return humanFootBreadthMeasure(foot, toes, definition);
  }
}
