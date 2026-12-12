import type {
  AutoMovieHumanSide,
  IAutoMovieVector3,
} from "@automovie/interface";

/** An aimed one-handed delivery of a held sports ball. */
export interface IStyledSportBallThrow {
  /** The throwing hand; the performer's dominant hand when absent. */
  side?: AutoMovieHumanSide;
  /** A portable sphere already held by this hand alone. */
  ball: string;
  /**
   * The style sets the release height, the release angle and the time to
   * release: overarm at 20 degrees above the horizontal after 0.65 s,
   * underarm at 40 degrees after 0.60 s, a toss at 50 degrees after 0.50 s.
   * The thrower's skill and the take vary the angle and the time
   * (provisional). The angle departs from the style's by a draw whose
   * standard deviation runs from 6 degrees for a novice to 2.5 for an elite,
   * truncated at two deviations and within 10 degrees overarm and 12
   * otherwise. The time runs from a fifth longer than the style's for a
   * novice to the style's for an elite, scattered 8 % to 3 %
   * (`AutoMovieMotionHumanVariation.quantity` on the `timing` axis).
   */
  style: "overarm" | "underarm" | "toss";
  /** Where the ball's centre is meant to pass, in world metres. */
  target: IAutoMovieVector3;
}
