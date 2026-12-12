import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** A fixed world point reached at a prescribed launch speed. */
export interface IAutoMovieMotionPropLaunchAimSpeed {
  /** The variant. */
  readonly type: "speed";

  /** World metres before any impact. A sphere aims its centre. */
  readonly point: IAutoMovieVector3;

  /**
   * Positive world metres per second at release.
   *
   * @exclusiveMinimum 0
   */
  readonly speed: number;

  /** Which trajectory reaches the point. Defaults to the lower arc. */
  readonly arc?: "low" | "high";
}
