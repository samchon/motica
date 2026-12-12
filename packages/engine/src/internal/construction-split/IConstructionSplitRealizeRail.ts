import type { IAutoMovieConstructionSkinCut, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

/*
 * A child's rail: its one station, or the curve of its declared or derived cut
 * (`IAutoMovieConstructionSplit.ICut`, `ICompose`).
 */
export interface IConstructionSplitRealizeRail {
  /*
   * The one station, or with a cut the middle of the stations it spans, mm.
   */
  station: number;

  /*
   * The rail's station at a child phase, mm.
   */
  at(psi: number): IAutoMovieResult<number, IAutoMovieGeometryError, null>;

  /*
   * The cut, when the rail is a curve.
   */
  cut?: IAutoMovieConstructionSkinCut.ICut;
}
