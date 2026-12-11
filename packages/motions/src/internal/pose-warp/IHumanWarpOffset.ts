import type { IAutoMovieMotionFrameSample, IAutoMovieVector3 } from "@automovie/interface";

/** A sampled target displacement and the moving frame that carries its key. */
export interface IHumanWarpOffset {
  offset: IAutoMovieVector3;
  frame: IAutoMovieMotionFrameSample | undefined;
}
