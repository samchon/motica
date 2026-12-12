import type { IAutoMovieMotionError, IAutoMovieMotionHumanPosture, IAutoMovieResult } from "@automovie/interface";

import type { IPutDownWrist } from "./IPutDownWrist";

export interface IPreparedPutDownWrist {
  first: IPutDownWrist;
  refit(posture: IAutoMovieMotionHumanPosture): IAutoMovieResult<IPutDownWrist, IAutoMovieMotionError, null>;
}
