import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

/**
 * Refuse a carried arm whose hand a fitted pose leaves off its carried place.
 */
export type CarryAdmission = (
  side: AutoMovieHumanSide,
  carry: Pick<IAutoMovieMotionHumanSegment.ICarry, "frame" | "position">,
  pose: IAutoMoviePose,
  filmTime?: number,
) => IAutoMovieResult<null, IAutoMovieMotionError>;
