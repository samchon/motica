import type {
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

/** The delivery's displayed wrist landmark, release angle and clock. */
export interface IDelivery {
  /** Wrist relative to the shoulder, in arm lengths. +X points outward. */
  wrist: IAutoMovieVector3;
  /** The release angle above the horizontal, degrees. */
  elevation: number;
  /** The release angle's trial standard deviation, degrees, by skill. */
  spread: IAutoMovieMotionHumanVariation.IRange;
  /** The most the release angle departs from `elevation`, degrees. */
  bound: number;
  /** Seconds from entry to release, by skill. */
  deliver: IAutoMovieMotionHumanVariation.IRange;
  /** Seconds from the release to the recovered stance. */
  recover: number;
  /** The hand's follow-through past the release, in arm lengths. */
  follow: number;
}
