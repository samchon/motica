import type { IAutoMovieSubjectBox } from "@automovie/interface";

import type { ICollisionMotionPoint } from "./ICollisionMotionPoint";

/**
 * A part's features, world box and thickness at one instant.
 */
export interface ICollisionMotionPose {
  /**
   * Feature points in world metres.
   */
  readonly points: readonly ICollisionMotionPoint[];
  /**
   * World bounds at the instant.
   */
  readonly box: IAutoMovieSubjectBox;
  /**
   * Smallest full extent in metres.
   */
  readonly thickness: number;
}
