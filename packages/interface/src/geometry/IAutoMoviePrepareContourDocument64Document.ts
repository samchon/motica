import type { IAutoMovieContourLoft64 } from "./IAutoMovieContourLoft64";
import type { IAutoMoviePrepareContourDocument64Slice } from "./IAutoMoviePrepareContourDocument64Slice";
import type { IAutoMoviePreparedContourEvent64 } from "./IAutoMoviePreparedContourEvent64";

/**
 * Prepared saved cuts and events for one contour loft. Supply finite,
 * increasing cut coordinates and a positive finite chord tolerance. Preparation
 * allocates cut and event records, borrows curve declarations and copies
 * terminal tuples. Addressable event refusals remain local.
 */
export interface IAutoMoviePrepareContourDocument64Document {
  /**
   * Events returned by admitContourEvents64, in admitted order; these retain
   * authored topology separately from mapped working incidence.
   */
  declaredEvents: IAutoMovieContourLoft64.IEvent[];
  /**
   * Increasing retained physical cuts. An empty cut is removed only when an
   * admitted supported event lies at that exact coordinate; other empty cuts
   * remain.
   */
  slices: IAutoMoviePrepareContourDocument64Slice[];
  /**
   * Mapped critical events aligned with declaredEvents, carrying millimetre
   * brackets, local loop incidence, copied terminal points and optional local
   * unsupported reasons.
   */
  events: IAutoMoviePreparedContourEvent64[];
  /** Upper cut ordinals in authored interval order, with undefined for refused brackets. */
  intervalSlabs?: readonly (number | undefined)[];
}
