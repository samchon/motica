import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan, IAutoMovieResult } from "@automovie/interface";

import type { IHumanThreadMeasure } from "../../overhead/IHumanThreadMeasure";

/** The wearable path and its natural clock before caller placement. */
export interface IThreadPlan {
  measure: IHumanThreadMeasure;
  plan(times: IHumanThreadMeasure): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null>;
}
