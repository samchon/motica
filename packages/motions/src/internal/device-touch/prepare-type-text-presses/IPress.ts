import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * One key's press and the previous key state on the same hand.
 */
export interface IPress {
  /**
   * The pressed key's local position.
   */
  at: IAutoMovieVector3;

  /**
   * Press instant, seconds since typing starts.
   */
  press: number;

  /**
   * The previous key or this hand's home key.
   */
  from: IAutoMovieVector3;

  /**
   * When the fingertip leaves the previous key for this one, seconds since
   * typing starts.
   */
  start: number;

  /**
   * Seconds from `start` to the press, positive since the press times strictly
   * increase.
   */
  span: number;

  /**
   * Seconds the lift takes after the press, positive.
   *
   * @exclusiveMinimum 0
   */
  lift: number;

  /**
   * This key's completed lift, seconds since typing starts.
   */
  end: number;
}
