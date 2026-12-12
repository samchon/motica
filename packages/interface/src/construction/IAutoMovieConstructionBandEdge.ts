import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieSolidCycle } from "./IAutoMovieSolidCycle";
import type { AutoMovieVector3Tuple } from "../geometry/AutoMovieVector3Tuple";
import type { IAutoMovieSolidSurface } from "./IAutoMovieSolidSurface";

/** A carried band and its correspondence to the child. */
export interface IAutoMovieConstructionBandEdge {
  /**
   * The band's surface, the strip's chart, name, orientation, period and
   * domain.
   */
  surface: IAutoMovieSolidSurface;

  /** The child's chart point on its rail at a band clock. */
  rail(clock: number): IAutoMovieResult<IAutoMovieSolidCycle.IChartPoint, IAutoMovieGeometryError, null>;

  /**
   * The band clock whose rail point stands at a child phase, in `[0, 2 pi)`:
   * the inverse of the monotone correspondence.
   */
  clock: (phase: number) => number;
}

/** Loop jets read along a band edge. */
export namespace IAutoMovieConstructionBandEdge {
  /** Sample a loop at a clock in radians. */
  export type Loop = (clock: number) => IAutoMovieResult<ILoopJet, IAutoMovieGeometryError, null>;
  /**
   * A band loop's own curve at one band clock, with its clock derivatives.
   *
   * It replaces the strip's loop edge so two bands that read one seam share its
   * points and tangents between columns as well as at them.
   */
  export interface ILoopJet {
    /** The loop curve's point at the clock, mm. */
    p: AutoMovieVector3Tuple;

    /** First derivative of the point in the band clock, mm per radian. */
    d1: AutoMovieVector3Tuple;

    /** Second derivative in the band clock, mm per squared radian. */
    d2: AutoMovieVector3Tuple;
  }
}
