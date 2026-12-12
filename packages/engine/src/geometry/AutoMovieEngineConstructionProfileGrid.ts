import type {
  IAutoMovieConstructionProfileGrid,
  IAutoMovieGeometryError,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieResult,
} from "@automovie/interface";

import { createConstructionProfileGrid } from "../internal/construction-profile/createConstructionProfileGrid";

/**
 * Source-owned piece grids for the existing mesh consumer, without a fitted
 * curve.
 *
 * Every original guide is a phase mark. A cell reads its original corners, edge
 * midpoints and centre. It refines station/phase directions whose linear chord
 * observations exceed the requested millimetre tolerance; a remaining
 * diagonal-centre discrepancy refines both directions. This finite criterion is
 * not a certified continuous maximum. Work/depth/representability limits refuse
 * the request instead of silently returning an unresolved coarse grid.
 *
 * Pure original functions and all their dependencies stay immutable through
 * preparation. A loop's station-major cache reuses exactly equal queries and
 * copies finite results; foreign source exceptions propagate unchanged.
 */
export namespace AutoMovieEngineConstructionProfileGrid {
  /**
   * Derive loop grids from original surface points. The chord tolerance is a
   * finite positive distance in millimetres. Each returned grid meets the
   * sampled chord criterion within the refinement limits.
   *
   * @param prepared Original profile and its named surface charts.
   * @param tolerance Chord distance in kernel millimetres.
   * @returns One grid per prepared loop, in declaration order.
   */
  export function create(
    prepared: IAutoMoviePreparedConstructionProfile.IPrepared,
    tolerance: number,
  ): IAutoMovieResult<IAutoMovieConstructionProfileGrid.IGrid[], IAutoMovieGeometryError, null> {
    return createConstructionProfileGrid(prepared, tolerance);
  }
}
