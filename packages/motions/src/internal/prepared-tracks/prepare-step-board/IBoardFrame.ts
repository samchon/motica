import type { IAutoMovieMotionError, IAutoMovieMotionFrameSample, IAutoMovieResult } from "@automovie/interface";

import type { Support } from "./Support";

export interface IBoardFrame {
  input?: string;
  support: Support;
  at(t: number): IAutoMovieResult<IAutoMovieMotionFrameSample, IAutoMovieMotionError, null>;
}
