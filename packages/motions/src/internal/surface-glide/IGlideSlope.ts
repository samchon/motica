import type {
  IAutoMovieMotionError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * The actual material the feet bear on and its preparation checks.
 */
export interface IGlideSlope {
  /**
   * The slope normal and entry heading as the glide's tangent frame.
   */
  rotation: IAutoMovieQuaternion;
  /**
   * The name of the staged bearing feature.
   */
  point: string;
  /**
   * Validate and project an entering world contact onto the plane.
   */
  enter(position: IAutoMovieVector3): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
  /**
   * Check a contact's entire straight or circular path against the deck.
   */
  travel(
    origin: IAutoMovieVector3,
    local: IAutoMovieVector3,
    distance: number,
    curvature: number,
  ): IAutoMovieResult<undefined, IAutoMovieMotionError, null>;
}
