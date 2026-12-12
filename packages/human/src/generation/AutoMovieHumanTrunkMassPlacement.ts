import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanTrunkMassPlacement,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkMassPlacementOf } from "../internal/trunk/trunk-mass-placement/humanTrunkMassPlacementOf";

/**
 * A trunk mass's AP axis from the actual original trunk section and its
 * declared apex. A closest point on a loft is a different datum: it can move
 * the supplied height and transverse place before the protrusion is drawn.
 *
 * @evidence contracts/common.md#principled-implementation Reads the identical trunk outlines and fullness through the engine owners, intersects that source section at the apex's Y/Z, and uses the AP difference to the apex as amplitude.
 * @evidence contracts/common.md#clear-and-simple-design One source placement record precedes the existing mass builder without realizing another host or defining another section representation.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Uses no loft layer, closest-foot recovery, mesh, private fit, target clamp or displaced old relief point.
 * @evidence contracts/common.md#meaningful-documentation States source units, level-chart admission, AP ownership and the distinction from final attachment.
 * @evidence contracts/performance.md#efficient-algorithms Prepares the actual scalar/fullness source once and one native point reader, then the existing bounded Illinois solve without a loft, phase derivatives or body rebuild.
 * @evidence contracts/performance.md#reuse-equivalent-work The admitted section is shared by every residual and the final point query within the placement.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns fixed-size owned tuples or one failure; no source, host or cache is retained.
 */
export namespace AutoMovieHumanTrunkMassPlacement {
  /**
   * Place an AP extreme without moving its height or transverse coordinate. The
   * selected front/back branch follows the source owner's convex-section
   * contract. Its existing sampled fault check rejects detected defects but is
   * not a continuous convexity certificate. The Illinois result's residual is
   * checked after its iteration limit; unsupported premises remain failures.
   *
   * @evidence contracts/common.md#principled-implementation Uses the production source's four signed edges, original fullness and fixed world-X/Z frame, then the same native Cartesian point and bracketed root owner.
   * @evidence contracts/common.md#clear-and-simple-design Returns the exact wall/axis/amplitude record or a named premise failure.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not force an out-of-box target, assume a sparse knot is a full surface, or reinterpret an oblique normal as an AP extreme.
   * @evidence contracts/common.md#meaningful-documentation Defines facing, target units, the source owner's convexity premise and sampled admission limit, and the 1e-9 mm scalar residual boundary.
   * @evidence contracts/performance.md#efficient-algorithms After original source preparation, Illinois reads two endpoints and at most one hundred iterative point residuals; successful return adds one residual check and one final point read, at most 104 point calls in total.
   * @evidence contracts/performance.md#reuse-equivalent-work Reuses the same native point closure throughout the root, residual check and final wall query; no full derivative capability is requested.
   * @evidence contracts/performance.md#bound-retention-and-release-resources All prepared sources and closures are call-local; only fixed-size placement data escapes.
   */
  export function of(
    part: IAutoMovieViewPart,
    target: AutoMovieVector3Tuple,
    facing: 1 | -1,
  ): IAutoMovieResult<IAutoMovieHumanTrunkMassPlacement.IPlacement, IAutoMovieGeometryError, null> {
    return humanTrunkMassPlacementOf(part, target, facing);
  }
}
