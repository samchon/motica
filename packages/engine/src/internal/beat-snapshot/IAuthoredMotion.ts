import type { IAutoMovieMotion, IAutoMoviePose } from "@automovie/interface";

/** A motion and its position in the authored motion list. */
export interface IAuthoredMotion {
  motion: IAutoMovieMotion;
  index: number;

  /** Read a clip-local pose, sharing preparation across beat samples. */
  sample: (instant: number) => IAutoMoviePose;
}
