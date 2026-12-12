import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

/** Only the certified effector track through the last admitted action second. */
export interface IHumanWarpPrefix extends IAutoMovieMotionHumanPreparedPart {
  end: number;
}
