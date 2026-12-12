import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanNeckBoundary,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanNeckBoundaryCreate } from "../internal/body-surface/neck-boundary/humanNeckBoundaryCreate";

/** Original regular neck boundary from shared scalar/section/frame laws, before either part or any raw chain. */
export namespace AutoMovieHumanNeckBoundary {
  /**
   * Admit the native section and prepare its neck seat at a physical Y station in millimetres.
   *
   * @evidence contracts/common.md#principled-implementation Reads the declared radius/centre laws at the original cut and constructs all four native support two-jets and the original fixed-axis frame2 directly. Native admission still evaluates that actual complete section.
   * @evidence contracts/common.md#clear-and-simple-design Publishes the boundary needed by both source consumers, without constructing a neck part, full head, loft, mesh or calibration.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not move the cut, copy a reference point, fit sampled points, extrapolate a finished curve or invent absent derivatives. The old seat's finite-difference convention remains explicitly separate from qualified jets.
   * @evidence contracts/common.md#meaningful-documentation The native family and frame use physical-Y mm; the seat is the old internal overlap interpretation, not a public neck-base landmark or anatomical certificate.
   * @evidence contracts/performance.md#efficient-algorithms Prepares one radius and one centre scalar, reads three fixed physical planes and admits one fixed-size native section. The admitted native quarter support gives the same cardinal maximum without building or sampling a raw ring.
   * @evidence contracts/performance.md#reuse-equivalent-work Both adjoining original consumers receive the same boundary descriptor; required scalar/neck constraints belong to the supplied common generating controls.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Only numeric section/frame/support records return. Prepared scalars, readings and native callbacks are call-owned and no completed part or chain is retained.
   */
  export function create(
    controls: IAutoMovieHumanHeadNeckCurves.IOutput,
    station: number,
  ): IAutoMovieResult<IAutoMovieHumanNeckBoundary.IOutput, IAutoMovieGeometryError, null> {
    return humanNeckBoundaryCreate(controls, station);
  }
}
