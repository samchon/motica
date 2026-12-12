import type {
  IAutoMovieResult,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidIntersectionWalk,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidIntersectionWalkCreate } from "../internal/solid-trace/solidIntersectionWalkCreate";

/**
 * Original arc-mode loop preparation, separate from parameterized trace
 * publication.
 */
export namespace AutoMovieEngineSolidIntersectionWalk {
  /**
   * Walk the loop by pseudo-arclength continuation and sample the accepted walk
   * at uniform accumulated chord distances. The periodic reference guide
   * supplies normal planes to the final exact surface solve.
   *
   * Each step predicts `P + h T` along the curve's unit tangent `T = n_A x n_B`
   * (turned with the previous) and corrects on the plane square to `T` through
   * the prediction. It halves a step that fails or lands more than a quarter
   * step off and ends where the start lies ahead within a step. The initial
   * step is the original part-phase arc `|A_phi| 2 pi / count`. Guide density
   * is independent of the continuation's step limit.
   *
   * The internal caller supplies captured count/tolerance values and the
   * unchanged walk and guide counts (64 steps and 4 guide points per target).
   * Valid finite counts, host-face indices and regular callback jets remain
   * premises, not new admissions. Failed first walks retain at most the two
   * actual terminal direction contexts. Observation never queries a surface or
   * changes a proposal.
   *
   * @param _closingSteps Compatibility argument for the former closing walk.
   * @returns The walk, or why it failed.
   */
  export function create(
    part: IAutoMovieSolidSurface,
    host: IAutoMovieSolidAtlas,
    input: IAutoMovieSolidIntersection.IInput,
    count: number,
    tolerance: number,
    walkSteps: number,
    walkPoints: number,
    _closingSteps: number,
  ): IAutoMovieResult<IAutoMovieSolidIntersectionWalk.IWalk, IAutoMovieGeometryError, null> {
    return solidIntersectionWalkCreate(
      part,
      host,
      input,
      count,
      tolerance,
      walkSteps,
      walkPoints,
      _closingSteps,
    );
  }
}
