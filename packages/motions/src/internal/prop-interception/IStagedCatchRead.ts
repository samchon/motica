import type {
  IAutoMovieMotionHumanCatchObject,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropLaunch,
} from "@automovie/interface";

/** The plan and the published prop trajectory that produced it. */
export interface IStagedCatchRead {
  plan: IAutoMovieMotionHumanCatchObject.IPlan;
  launch: IAutoMovieMotionPropLaunch;
  reader: IAutoMovieMotionHumanPropReader;
}
