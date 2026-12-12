import type {
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

/**
 * The aim at a film second, on the aiming person's posture then.
 */
export type HumanAimReader = (
  t: number,
  posture: IAutoMovieMotionHumanPosture,
) => IAutoMovieResult<IAutoMovieMotionHumanPerformanceAim.IResult, IAutoMovieMotionError, null>;
