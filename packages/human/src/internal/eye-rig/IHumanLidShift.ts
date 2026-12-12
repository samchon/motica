import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** A weighted direct or pose-driven contribution to the skin. */
export interface IHumanLidShift {
  /** Sparse displacement in metres before skinning. */
  position: AutoMovieVector3Tuple;

  /** Corresponding normal delta before skinning. */
  normal: AutoMovieVector3Tuple;
}
