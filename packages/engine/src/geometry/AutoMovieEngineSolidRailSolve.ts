import type {
  AutoMovieVector3Tuple,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidRailSolve,
  IAutoMovieSolidRailSolveAtlasSection,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidRailSolveAtlas } from "../internal/solid-rail/solidRailSolveAtlas";
import { solidRailSolveOffset } from "../internal/solid-rail/solidRailSolveOffset";
import { solidRailSolveProject } from "../internal/solid-rail/solidRailSolveProject";
import { solidRailSolveSection } from "../internal/solid-rail/solidRailSolveSection";

/** Local normal-section/chord rail solves on owned surface charts. */
export namespace AutoMovieEngineSolidRailSolve {
  /**
   * Solve the host's normal section across explicitly adjacent owned charts.
   *
   * @param host Frozen host faces and their declared boundary-foot maps.
   * @param face Face supplying the original first-order guess.
   * @param start First-order rail chart guess; it is not a published point.
   * @param from Original intersection position, mm.
   * @param m Fixed normal-section plane normal.
   * @param direction Original outward unit world direction.
   * @param width Positive world chord, mm.
   * @param steps Newton iteration bound.
   * @param rounding Original relative plane/chord residual allowance.
   * @param switches Maximum accepted chart transitions.
   * @param report Filled, when given, with why a null was returned and the
   *   face, chart, residuals and remaining switches at that moment.
   * @returns One actually retained solution, or null on numerical/open-boundary
   *   failure.
   */
  export function atlas(
    host: IAutoMovieSolidAtlas,
    face: number,
    start: readonly [number, number],
    from: Readonly<AutoMovieVector3Tuple>,
    m: Readonly<AutoMovieVector3Tuple>,
    direction: Readonly<AutoMovieVector3Tuple>,
    width: number,
    steps: number,
    rounding: number,
    switches: number,
    report?: IAutoMovieSolidRailSolve.IAtlasReport,
  ): IAutoMovieSolidRailSolveAtlasSection | null {
    return solidRailSolveAtlas(
      host,
      face,
      start,
      from,
      m,
      direction,
      width,
      steps,
      rounding,
      switches,
      report,
    );
  }

  /** Settle a positive-width normal section from a regional chart guess. */
  export function section(
    surface: IAutoMovieSolidSurface,
    start: readonly [number, number],
    from: Readonly<AutoMovieVector3Tuple>,
    m: Readonly<AutoMovieVector3Tuple>,
    width: number,
    steps: number,
    rounding: number,
  ): ReturnType<typeof solidRailSolveSection> {
    return solidRailSolveSection(
      surface,
      start,
      from,
      m,
      width,
      steps,
      rounding,
    );
  }

  /** Solve positive world chord length along a supplied owned-chart jet reader. */
  export function offset(
    along: (l: number) => IAutoMovieSolidSurface.IJet | null,
    d: readonly [number, number],
    from: Readonly<AutoMovieVector3Tuple>,
    width: number,
    steps: number,
    rounding: number,
    start?: number,
  ): number | null {
    return solidRailSolveOffset(along, d, from, width, steps, rounding, start);
  }

  /**
   * Project a world direction onto a receiving surface's tangent plane.
   *
   * @param j The jet at the receiving chart point.
   * @param world The direction to carry in world space.
   * @returns Chart coefficients of unit world speed, or null when the tangent
   * basis is singular or the direction has zero projection.
   */
  export function project(
    j: IAutoMovieSolidSurface.IJet,
    world: Readonly<AutoMovieVector3Tuple>,
  ): [number, number] | null {
    return solidRailSolveProject(j, world);
  }
}
