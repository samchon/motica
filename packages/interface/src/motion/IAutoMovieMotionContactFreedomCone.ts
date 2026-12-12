import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * A held tool's line that may slope within a cone about the site's line
 * and turn freely about itself (a saw's blade sloped down to its cut, a
 * brush tilted on a wall): the line's angle from {@link axis} stays between
 * {@link from} and {@link to}, in any direction round it. The contact stays
 * on the site.
 *
 * Use it where the tool's slope is free within a range but its line
 * matters. For a line held exactly, use {@link IAutoMovieMotionContactFreedomCylinder} about it.
 */
export interface IAutoMovieMotionContactFreedomCone {
  /** The variant's tag. */
  type: "cone";

  /** The site's line, the cone's axis. The contact lies on it. */
  axis: IAutoMovieVector3;

  /**
   * The least angle of the line from `axis`, degrees, at least 0.
   *
   * @minimum 0
   */
  from: number;

  /**
   * The greatest angle of the line from `axis`, degrees, at least `from`
   * and at most 180.
   *
   * @maximum 180
   */
  to: number;
}
