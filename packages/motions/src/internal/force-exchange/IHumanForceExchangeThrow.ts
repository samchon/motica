import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

/** A throw or its admitted portion, read by seconds since the break. */
export interface IHumanForceExchangeThrow {
  release: number;
  end: number;
  posture(t: number): IAutoMovieMotionHumanPosture;
}
