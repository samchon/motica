import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { IToolPlaybackWork } from "./IToolPlaybackWork";

/**
 * The record of `IPrepareToolPlaybackProps`'s site.
 */
export type IPrepareToolPlaybackProps<
  Plan extends IAutoMovieMotionHumanActionPlan = IAutoMovieMotionHumanActionPlan,
> = {
  plan: Plan;
  body: IAutoMovieMotionHumanBody;
  side: AutoMovieHumanSide;
  base: IAutoMovieMotionHumanActionPlan.Read;
  clock: IAutoMovieMotionClock;
  fingers: IAutoMovieMotionHumanPosture["joints"];
  ready: number;
  recover: number;
  work?: IToolPlaybackWork;
};
