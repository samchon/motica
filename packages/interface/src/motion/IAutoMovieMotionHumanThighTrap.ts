import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanGymnastics } from "./IAutoMovieMotionHumanGymnastics";

/** Receive a descending football on one thigh while the opposite sole bears. */
export interface IAutoMovieMotionHumanThighTrap {
  /** The incoming loose ball with one spherical collider. */
  ball: string;

  /** The raised leg. The opposite sole stays on its entry support. */
  side: AutoMovieHumanSide;

  /** Fraction of the upper-leg link from hip to knee at the front-face contact. */
  share: number;

  /** Shift weight over the opposite foot before opening the raised leg. */
  gather: IAutoMovieMotionHumanGymnastics.IBeat;

  /** Raise the receiving thigh to the authored shape before impact. */
  lift: IAutoMovieMotionHumanGymnastics.IBeat;

  /** Time and posture as the ball meets the receiving thigh. */
  receive: IAutoMovieMotionHumanGymnastics.IBeat;

  /** Return the raised foot to its entry sole frame. */
  lower: IAutoMovieMotionHumanGymnastics.IBeat;

  /** Re-establish a two-foot stance after the sole lands. */
  settle: IAutoMovieMotionHumanGymnastics.IBeat;
}
