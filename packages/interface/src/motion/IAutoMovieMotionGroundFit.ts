import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionGround } from "./IAutoMovieMotionGround";

/**
 * Data contracts of a ground fit: the plane that best carries a body's support
 * points on uneven ground, and the body placed on it, shared by hooves, tyre
 * patches and hull points.
 *
 * `AutoMovieEngineMotionGroundFit` reads them. The plane is the least-squares
 * height plane through the support points, from its 3 × 3 normal equations, as
 * the pelvis offset of foot IK in Unreal and Unity averages the feet.
 */
export namespace IAutoMovieMotionGroundFit {
  /**
   * A non-vertical plane, world metres: `y = point.y + slope.x (x − point.x) +
   * slope.z (z − point.z)`.
   */
  export interface IPlane {
    /** The plane's point over the support points' plan centroid. */
    point: IAutoMovieVector3;

    /** Its unit normal, pointing up (`normal.y > 0`). */
    normal: IAutoMovieVector3;

    /** Its rise per metre along world `x` and along world `z`. */
    slope: ISlope;
  }

  /** A plane's rise per metre along world `x` and `z`. */
  export interface ISlope {
    /** Rise per metre along world `x`. */
    x: number;

    /** Rise per metre along world `z`. */
    z: number;
  }

  /** A body to place on the ground. */
  export interface IProps {
    /**
     * The body's support points in its own frame, metres, such as hoof soles,
     * tyre patches or hull sample points.
     */
    contacts: readonly IAutoMovieVector3[];

    /**
     * The body's level placement: its plan position and heading. Its height
     * and any tilt are replaced by the fit.
     */
    placement: IAutoMovieTransform;

    /** The ground; level at `y = 0` when absent. */
    ground?: IAutoMovieMotionGround;
  }

  /** A body placed on the ground. */
  export interface IFit {
    /**
     * The body's world placement: its heading kept, its up turned onto the
     * plane's normal, and the support points' centroid on the plane over its
     * level plan position.
     */
    placement: IAutoMovieTransform;

    /** The fitted ground plane. */
    plane: IPlane;

    /**
     * Per support point, in `contacts` order, the ground's height under the
     * placed point minus the placed point's height, metres: positive where
     * the ground rises into it, the travel a strut or a leg takes up.
     */
    residuals: number[];
  }

  /** A fitted plane or placed body, with findings on the support inputs. */
  export type IResult<Value> =
    IAutoMovieResult<Value, IAutoMovieConstraintError, null>;
}
