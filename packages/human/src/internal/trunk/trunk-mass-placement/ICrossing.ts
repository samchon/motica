import type { AutoMovieVector2Tuple } from "@automovie/interface";

/** The admitted polar phase and its already measured local point. */
export interface ICrossing {
  /** Phase on the selected front or back branch, in radians. */
  phase: number;

  /** Local section coordinates in millimetres. */
  point: AutoMovieVector2Tuple;
}
