import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import type { IHumanTravelDisplay } from "./IHumanTravelDisplay";

/** Select a physically admitted plan using its displayed clearance. */
export interface IPreparedHumanTravelAvoidance<Params> {
  select<Plan, Fallback = null>(
    prepare: (context: IAutoMovieMotionHumanActionContext<Params>) => IAutoMovieResult<Plan, IAutoMovieMotionError, Fallback>,
    read: (plan: Plan) => IHumanTravelDisplay,
  ): IAutoMovieResult<Plan, IAutoMovieMotionError, Plan | Fallback>;
}
