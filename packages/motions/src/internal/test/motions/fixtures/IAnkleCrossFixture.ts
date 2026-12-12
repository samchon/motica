import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanSeated } from "@automovie/interface";

/** A canonical rig and the chair that supports its seated transition. */
export interface IAnkleCrossFixture {
  body: IAutoMovieMotionHumanBody;
  seat: IAutoMovieMotionHumanSeated.ISeat;
}
