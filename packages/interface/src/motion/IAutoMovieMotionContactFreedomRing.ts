import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionContactFreedom } from "./IAutoMovieMotionContactFreedom";

/**
 * A grip on a wheel's rim (a steering wheel, a valve wheel, a ship's
 * wheel): the hand rolls freely about the rim, as round a bar, and may also
 * go round the wheel's centre, turning about the wheel's axis as it goes,
 * within {@link arc} when given. The contact moves on the circle of
 * {@link radius} about the axis through the centre, which lies
 * {@link radius} along {@link inward} from the site's contact.
 *
 * Use it where the hand may change its place on the rim, as hand-over-hand
 * steering does. For a hand that keeps its place on the rim, use
 * {@link IAutoMovieMotionContactFreedomCylinder} about the rim's tangent.
 */
export interface IAutoMovieMotionContactFreedomRing {
  /** The variant's tag. */
  type: "ring";

  /** The wheel's axis of revolution. */
  axis: IAutoMovieVector3;

  /** The direction from the contact to the wheel's centre, across `axis`. */
  inward: IAutoMovieVector3;

  /**
   * The distance from the contact to the wheel's centre, metres, positive:
   * the rim's radius at the contact.
   *
   * @exclusiveMinimum 0
   */
  radius: number;

  /**
   * How far round the centre the contact may go from the site's, degrees,
   * read right-handed about {@link axis}. Free the whole way round when
   * absent.
   */
  arc?: IAutoMovieMotionContactFreedom.ITurn;
}
