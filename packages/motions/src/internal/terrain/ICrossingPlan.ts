import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

/** Geometry and supporting contacts consumed by a crossing audit. */
export interface ICrossingPlan extends Pick<IAutoMovieMotionHumanActionPlan, "end" | "contacts" | "events"> {
  posture(t: number): IAutoMovieMotionHumanPosture | IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>;
}
