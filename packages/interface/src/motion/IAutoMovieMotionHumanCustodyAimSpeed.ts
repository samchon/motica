import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";

/** A target the prop reaches when released at a speed; the angle follows. */
export interface IAutoMovieMotionHumanCustodyAimSpeed {
  /** The variant's tag. */
  type: "speed";

  /** The target, read at the arrival second, so a moving receiver is led. */
  target: IAutoMovieMotionFrameTarget;

  /**
   * The release speed, metres per second, positive.
   *
   * @exclusiveMinimum 0
   */
  speed: number;

  /** Which of the two angles that reach the target; `low` when absent. */
  arc?: "low" | "high";

  /** Metres the arrival may miss; the defaults key `contact.touch` when absent. */
  tolerance?: number;
}
