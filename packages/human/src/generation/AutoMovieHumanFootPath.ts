import type {
  IAutoMovieHumanFootPath,
} from "@automovie/interface";

import { humanFootPath } from "../internal/foot/foot-path/humanFootPath";
import { humanFootPathMinimum } from "../internal/foot/foot-path/humanFootPathMinimum";

/**
 * Samples generated loft paths for the optional rigid foot display, never a construction input.
 *
 * @evidence contracts/common.md#principled-implementation Reads engine source-path samples for display metadata without claiming continuous extrema or exact arclength.
 * @evidence contracts/common.md#clear-and-simple-design Owns bounded phase search and retained-path conversion in one display-only module.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not move a generated point, fit a footprint or feed sampled display measurements back into source construction.
 * @evidence contracts/common.md#meaningful-documentation States station/physical units, sample budgets and the limitations of polygon descriptors and arbitrary-objective refinement.
 * @evidence contracts/performance.md#efficient-algorithms Each search has 64 initial plus at most 80 refinement evaluations; path conversion is linear in retained phases.
 * @evidence contracts/performance.md#reuse-equivalent-work Each query reuses one engine sampler and each retained path reuses its own sampled points for descriptors.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Temporary samples and search state are query-local; returned arrays belong to the display caller.
 */
export namespace AutoMovieHumanFootPath {
  /**
   * Sample an objective at 64 phases and refine its best bracket by 40 golden-section steps.
   * Returns the lowest score among those evaluations. An arbitrary objective
   * need not be unimodal, so neither the bracket nor the global minimum is
   * certified. The caller names a display objective; no loft point is moved.
   *
   * @evidence contracts/common.md#principled-implementation Reads the engine's loft sampler directly and returns the best actually evaluated objective value, without claiming a continuous extremum.
   * @evidence contracts/common.md#clear-and-simple-design One material-address query is shared by anatomical landmarks and retained footprint extrema.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts No floor projection, fitted point or geometry cache replaces source evaluation.
   * @evidence contracts/common.md#meaningful-documentation States the sample/refinement budget and lack of a global guarantee for arbitrary objectives; this is display-only metadata.
   * @evidence contracts/performance.md#efficient-algorithms Uses 64 initial and at most 80 refinement evaluations per path, with constant retained state.
   * @evidence contracts/performance.md#reuse-equivalent-work One engine sampler serves all evaluations of the same path query.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Retains only the best point and current bracket during one synchronous query.
   */
  export function minimum(
    address: IAutoMovieHumanFootPath.IAddress,
    score: IAutoMovieHumanFootPath.MinimumScore,
  ): ReturnType<typeof humanFootPathMinimum> {
    return humanFootPathMinimum(address, score);
  }

  /**
   * Copy the retained phase samples into physical metres and measure their
   * projected extents and cyclic chord-polygon perimeter. These are sampled
   * descriptors, not continuous loft extrema or exact curve arclength.
   *
   * @evidence contracts/common.md#principled-implementation Every emitted point is Loft.ring at the retained chain, station and phase, with the caller's one unit conversion.
   * @evidence contracts/common.md#clear-and-simple-design Material addresses accompany points; sampled extents and normalized cyclic chord lengths serve display metadata only.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Refuses collapsed or overflowing paths instead of inventing a ring or flattening its source.
   * @evidence contracts/common.md#meaningful-documentation Distinguishes calibration station and physical coordinates, and sampled polygon measurements from continuous extrema and arclength.
   * @evidence contracts/performance.md#efficient-algorithms Uses linear passes over the small retained phase set.
   * @evidence contracts/performance.md#reuse-equivalent-work Reuses the retained samples for projected extents, chord perimeter and display coordinates.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns owned small arrays without retaining the source calibration or sampler.
   */
  export function path(
    address: IAutoMovieHumanFootPath.IAddress,
    phases: number[],
    scale: number,
  ): ReturnType<typeof humanFootPath> {
    return humanFootPath(address, phases, scale);
  }
}
