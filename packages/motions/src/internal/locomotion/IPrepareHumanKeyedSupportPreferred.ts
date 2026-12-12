import type { IAutoMovieMotionHumanBase } from "@automovie/interface";

export interface IPrepareHumanKeyedSupportPreferred
  extends Omit<IAutoMovieMotionHumanBase.ISupportKey, "time"> {
  name: string;
  time: number;
}
