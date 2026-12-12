import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionFrameTargetSite } from "./IAutoMovieMotionFrameTargetSite";
import type { IAutoMovieMotionHumanHand } from "./IAutoMovieMotionHumanHand";

/**
 * Work a garment's or a pouch's fastener with one hand's pinch: draw a zip by
 * its pull, or pass a button through its opening.
 */
export interface IAutoMovieMotionHumanFasten {
  /** What is fastened: a zip's pull and slider, or a button and its opening. */
  fastener: IAutoMovieMotionHumanHand.IFastener;

  /** Closing it or opening it; `close` when absent. */
  direction?: "close" | "open";

  /** The site the other hand holds the cloth or the casing by; none when absent. */
  steady?: IAutoMovieMotionFrameTargetSite;

  /**
   * Positive stroke duration at unit tempo, seconds. Required: no natural value
   * is defined, so the author sets it (provisional: no timing study was read).
   *
   * @exclusiveMinimum 0
   */
  duration: number;

  /** The pinching hand; the right when absent. */
  hand?: AutoMovieHumanSide;
}
