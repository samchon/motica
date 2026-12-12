import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import type { IPreparedWalkStation } from "./IPreparedWalkStation";

/** The route's resolved context and available bound station reader. */
export interface IResolvedWalkStation<P> {
  context: IAutoMovieMotionHumanActionContext<P>;
  station?: IPreparedWalkStation;
}
