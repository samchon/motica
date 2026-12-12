import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieProjectileContinueOutcomeBounce } from "./IAutoMovieProjectileContinueOutcomeBounce";
import type { IAutoMovieProjectileContinueOutcomePass } from "./IAutoMovieProjectileContinueOutcomePass";
import type { IAutoMovieProjectileContinueOutcomeRoll } from "./IAutoMovieProjectileContinueOutcomeRoll";
import type { IAutoMovieProjectileContinueOutcomeStick } from "./IAutoMovieProjectileContinueOutcomeStick";
import type { IAutoMovieProjectileContinueSegmentFlight } from "./IAutoMovieProjectileContinueSegmentFlight";
import type { IAutoMovieProjectileContinueSegmentRest } from "./IAutoMovieProjectileContinueSegmentRest";
import type { IAutoMovieProjectileContinueSegmentRoll } from "./IAutoMovieProjectileContinueSegmentRoll";

/**
 * Authored contact responses and analytical flight, roll or rest continuations
 * on the launch clock.
 */
export namespace IAutoMovieProjectileContinue {
  /**
   * Caller-selected response to a resolved projectile contact.
   *
   * Kind separates stick depth in metres, bounce restitution/friction, roll
   * resistance and pass speed loss; coefficients are dimensionless except depth
   * and optional roll radius.
   * AutoMovieEnginePhysicalProjectile.prepareContinueFlight applies the chosen
   * analytical response using the contact's world normal; it does not select an
   * outcome from material names or modify the original flight. The producer
   * checks nonnegative depth/friction/resistance and restitution/loss in [0,1]
   * on their branch. A supplied bounce-to-roll radius and resistance are both
   * admitted before deciding whether rolling is selected.
   */
  export type IOutcome =
    | IAutoMovieProjectileContinueOutcomeStick
    | IAutoMovieProjectileContinueOutcomeBounce
    | IAutoMovieProjectileContinueOutcomeRoll
    | IAutoMovieProjectileContinueOutcomePass;

  /**
   * A projectile that bounces as a ball: its contact lies `radius` from its
   * centre along the surface normal, and its spin turns that point. Friction's
   * impulse stops where the contact point stops sliding, the rolling limit of a
   * rigid ball's oblique impact (Brach, Mechanical Impact Dynamics, 1991, ch.
   * 4, the critical impulse ratio), the grip a bouncing ball shows once its
   * bottom comes to rest on the surface (Cross 2002, Am J Phys 70:1093).
   */
  export interface IBall {
    /** From the centre to the contact point, metres, finite and positive. */
    radius: number;

    /**
     * The moment of inertia about a diameter over the mass times the radius
     * squared, finite and positive: 2/5 for a uniform solid ball, 2/3 for a
     * thin hollow shell.
     */
    gyration: number;

    /**
     * The angular velocity arriving at the contact, world radians per second;
     * not turning when absent.
     */
    spin?: IAutoMovieVector3;
  }

  /**
   * Flight, rolling or resting continuation on the original flight's launch
   * clock.
   *
   * From and until are seconds since that launch; position/origin are world
   * metres, velocity m/s and rolling deceleration m/s².
   * AutoMovieEnginePhysicalProjectile.prepareContinueFlight returns a new
   * segment but may retain source gravity, attitude or pose objects. Its at
   * reader can return borrowed rest positions or held rotations, so consumers
   * treat nested values as read-only. A rolling segment omits along-slope
   * gravitational acceleration; until is Infinity only for nonzero speed with
   * zero deceleration. Optional rotation is absent when the source has no
   * attitude.
   */
  export type ISegment =
    | IAutoMovieProjectileContinueSegmentFlight
    | IAutoMovieProjectileContinueSegmentRoll
    | IAutoMovieProjectileContinueSegmentRest;

  /** The `roll` of the `kind: "bounce"` variant of `Outcome`. */
  export interface IOutcomeBounceRoll {
    /**
     * Finite nonnegative radius in metres used as the strict rebound-height
     * threshold; admitted whenever roll is supplied, even when no roll is
     * selected.
     *
     * @minimum 0
     */
    radius: number;

    /**
     * Dimensionless finite nonnegative rolling resistance; admitted whenever
     * this bounce supplies roll, before selecting its continuation.
     *
     * @minimum 0
     */
    resistance: number;
  }
}
