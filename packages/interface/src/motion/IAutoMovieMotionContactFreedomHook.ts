import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * Fingers hooked over a bar or strap with no thumb round it (an oar's
 * handle, a bag's strap, a pull-up bar in a hook grip): the hand rolls
 * freely about the bar's axis, as {@link IAutoMovieMotionContactFreedomCylinder} does. The bar may also
 * lie diagonally across the flexed fingers, up to {@link diagonal}, which
 * is a turn about the palm's normal.
 *
 * Use it only where no thumb wraps the bar; a full fist is
 * {@link IAutoMovieMotionContactFreedomCylinder}, which frees no diagonal.
 */
export interface IAutoMovieMotionContactFreedomHook {
  /** The variant's tag. */
  type: "hook";

  /** The bar's axis. The contact lies on it. */
  axis: IAutoMovieVector3;

  /**
   * The palm's outward normal, across {@link axis}: the axis the diagonal
   * turns about.
   */
  across: IAutoMovieVector3;

  /**
   * The largest diagonal of the bar across the fingers, degrees either way
   * from the site's, at least 0 and below 90: the angle at which the bar
   * still lies across the middle phalanges of the index and little
   * fingers. Cite the source of the value where it is declared.
   *
   * @minimum 0
   * @exclusiveMaximum 90
   */
  diagonal: number;
}
