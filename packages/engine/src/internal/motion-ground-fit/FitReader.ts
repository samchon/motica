import type {
  IAutoMovieMotionGround,
  IAutoMovieMotionGroundFit,
} from "@automovie/interface";

/** The reader of one ground fit at a level placement. */
export type FitReader<Value> = (
  placement: IAutoMovieMotionGroundFit.IProps["placement"],
  ground?: IAutoMovieMotionGround,
) => IAutoMovieMotionGroundFit.IResult<Value>;
