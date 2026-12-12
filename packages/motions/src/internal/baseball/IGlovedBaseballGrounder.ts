import type { IAutoMovieMotionHumanIntercept } from "@automovie/interface";

/** Meet the anchored ball at the worn glove's pocket. */
export interface IGlovedBaseballGrounder {
  type: "gloved";
  request: IAutoMovieMotionHumanIntercept.IGloved<string>;
}
