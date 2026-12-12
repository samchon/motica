import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionFrameTargetSite } from "./IAutoMovieMotionFrameTargetSite";

/** A defender following an attacker while protecting a point or prop site. */
export interface IAutoMovieMotionHumanCourtGuard {
  /** The already-placed attacker's subject. */
  opponent: string;

  /** A world point in metres, or a named site on a moving prop. */
  protect: IAutoMovieVector3 | Required<IAutoMovieMotionFrameTargetSite>;

  /** Requested separation from the attacker toward the protected point, metres. */
  gap: number;

  /** How long to follow the attacker's path before settling, seconds. */
  seconds: number;

  /** Offset left of the attacker-to-goal line in metres, zero when absent. */
  bias?: number;

  /** Delay in responding to the attacker, seconds. Defaults to 0.18 to 0.22 seconds by skill. */
  reactionLag?: number;

  /** The free hand to raise for a contest. Omission keeps both hands ready. */
  contest?: AutoMovieHumanSide;
}
