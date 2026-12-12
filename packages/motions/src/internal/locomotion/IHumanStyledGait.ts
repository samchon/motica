import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanGait,
} from "@automovie/interface";

import type { planHumanGait } from "../gait-admission/planHumanGait";

/** A named gait whose admission can retain a completed walking interval. */
export interface IHumanStyledGait<P extends IAutoMovieMotionHumanGait.IParams>
  extends Omit<IAutoMovieMotionHumanActionLaw<P>, "plan"> {
  plan(context: IAutoMovieMotionHumanActionContext<P>): ReturnType<typeof planHumanGait>;
}
