import type { IAutoMovieMotionHumanIntercept } from "@automovie/interface";

/** Meet the anchored ball and take it into the bare receiving hand. */
export interface IBareBaseballGrounder {
  type: "bare";
  solve: IAutoMovieMotionHumanIntercept.ISolve;
  take: Omit<IAutoMovieMotionHumanIntercept.ITake<string>, "meeting">;
}
