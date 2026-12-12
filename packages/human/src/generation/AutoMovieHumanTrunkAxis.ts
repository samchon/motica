import type {
  IAutoMovieHumanTrunkAxis,
  IAutoMovieGeometryError,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkAxisCreate } from "../internal/trunk/trunk-axis/humanTrunkAxisCreate";

/**
 * Place the local AP radius on the world back source in their common
 * root/angle parameter: X=back+radius, anterior=back+2radius. World Y stays
 * physical station. Shared scalar values and both jets at the union of knots
 * give piecewise-polynomial addition, not another fit in physical height.
 * Radial shape, named points and pole values stay owned by their inputs;
 * binary64 copying does not certify final loft fidelity or a smooth cap.
 *
 * @evidence contracts/common.md#principled-implementation Adds piecewise quintic scalar owners in their identical engine parameter. The union of their knots and both jets determines the sum on every common span; the independent physical-height coordinate remains an identity. Binary64 replay is checked, not interval-certified.
 * @evidence contracts/common.md#clear-and-simple-design Owns only world placement of the existing local AP radius. TrunkViewPart retains anatomical sites, fullness and radial shape; the engine retains scalar preparation and evaluation.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Uses no reference residual, fixture selector, substituted curve evaluator or endpoint recentering. Invalid shared spans return the original source failure rather than a fallback axis.
 * @evidence contracts/common.md#meaningful-documentation States fixed chart directions, millimetre-to-metre ownership, common-parameter jets, pole defaults and the limits of the polynomial identity.
 * @evidence contracts/performance.md#efficient-algorithms For n combined input knots, prepares a fixed number of scalar sources, sorts their union and scans those small authored lists when assigning identities. These scans cost O(n squared) time and O(n) retained output; no loft or surface is sampled.
 * @evidence contracts/performance.md#reuse-equivalent-work The returned axis declaration is shared by original source observation and the production tree through SiteViewPart. No mutable global cache or equivalence inference is introduced.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Each call owns its temporary prepared curves and returned axis/back record. Temporaries become unreachable on return; the caller owns the result, with no process, renderer or external handle.
 */
export namespace AutoMovieHumanTrunkAxis {
  /**
   * Add actual source values and parameter jets without recentering their
   * first values. At a closure, an unspecified back jet is minus the radial
   * jet so the axis has zero parameter jets. Back values and explicit jets
   * must already be authored for the radius-selected parameter. This factory
   * replaces any input back.parameter; it does not reparameterize another
   * existing scalar curve or transfer jets from a different parameter.
   *
   * @param back World-X knots, calibration mm, spanning the same endpoints, with jets in the selected radial parameter's normalized span. The current production caller supplies no parameter or authored back jets.
   * @param radius Actual positive AP outline, including bounds and pole jets.
   * @param ends Actual radial closing endpoints, calibration mm.
   * @returns Shared metre axis and back declaration, or the source failure.
   *
   * @evidence contracts/common.md#principled-implementation Interprets supplied back knots/jets in the radius-selected parameter, reads both engine-prepared sources, merges their partitions and adds both jets with the same normalized span. It does not preserve an independently parameterized back curve. Y has two physical-station endpoints; missing pole back jets cancel radial jets while explicit jets keep their authored meaning only in the selected parameter.
   * @evidence contracts/common.md#clear-and-simple-design Returns one placement record or a source failure string. The existing ConstructionView adapter performs the single unit conversion, and SiteViewPart supplies loft/tree consumption.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not sample, fit, clamp or move named values to make an axis pass. Shared station span and a positive finite parameter span are explicit admissions; scalar failures propagate.
   * @evidence contracts/common.md#meaningful-documentation Documents the polynomial-addition premise, endpoint jet convention, units, failure return and lack of final G2 certification; the analytic coordinate test exercises the same public axis path.
   * @evidence contracts/performance.md#efficient-algorithms Uses a fixed number of preparations plus a sorted union of n knots; identity lookup scans give O(n squared) time and O(n) space for the small authored trunk lists. No full Human or mesh is constructed.
   * @evidence contracts/performance.md#reuse-equivalent-work Prepares each source once per call and reads those same preparations at every union knot. The returned axis is the actual observer/tree declaration, with no persistent cache.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Temporary preparations belong to this synchronous call and leave scope on success or failure. Returned plain declarations belong to the caller; no host or task is acquired.
   */
  export function create(
    back: IAutoMovieViewPart.IOutline,
    radius: IAutoMovieViewPart.IOutline,
    ends: IAutoMovieViewOutline.IEnds,
  ): IAutoMovieResult<IAutoMovieHumanTrunkAxis.IResult, IAutoMovieGeometryError, null> {
    return humanTrunkAxisCreate(back, radius, ends);
  }
}
