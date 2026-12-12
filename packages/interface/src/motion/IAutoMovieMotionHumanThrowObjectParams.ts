import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieProjectile } from "../physics/IAutoMovieProjectile";
import type { IAutoMovieMotionHumanThrowObjectForm } from "./IAutoMovieMotionHumanThrowObjectForm";
import type { IAutoMovieMotionHumanThrowObjectLever } from "./IAutoMovieMotionHumanThrowObjectLever";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * A one-handed throw that releases a held prop toward a target from planted
 * feet.
 *
 * The plan reports `release`, decisive, where the held prop goes into flight,
 * and `contact` at the same second. The throw refuses a throwing hand that
 * holds nothing or does not hold the named prop, a style with no planted
 * release, an implement and a flight attitude (none composed yet, #4955), and
 * a target the style's angles cannot reach. Take the prop up in the throwing
 * hand before the throw.
 *
 * It takes no manner: the delivery's clock is its style's, drawn by the
 * thrower's skill and the take's seed, and no delivery composes a manner yet,
 * so a performer's style leaves it unchanged.
 */
export interface IAutoMovieMotionHumanThrowObjectParams {
  /** The target to reach on the ballistic path. */
  target: IAutoMovieMotionTarget;

  /**
   * The style; `overarm` when absent. It places the releasing hand relative to
   * the entered shoulder and fixes the release angle and the time to release,
   * each varied by the thrower's skill and the take; `overarm`, `underarm` and
   * `toss` have them, and the other styles are refused
   * ({@link IAutoMovieMotionHumanThrowObjectForm.Style}). The speed follows from
   * the distance and the angle by the range equation, so a farther target is a
   * faster throw. An `underarm` throw releases near the throwing-side hip.
   */
  style?: IAutoMovieMotionHumanThrowObjectForm.Style;

  /**
   * The throwing hand: when absent, the hand that holds `prop`, or with no
   * `prop` the performer's dominant hand.
   */
  hand?: AutoMovieHumanSide;

  /**
   * The held prop thrown: it rides the hand to the release, then flies from it
   * (`IAutoMovieMotionHumanActionPlan.launches`). Whatever the throwing hand
   * holds when absent; a hand that holds nothing is refused.
   */
  prop?: string;

  /**
   * The nominal release angle above the horizontal, degrees; the style's when
   * absent ({@link IAutoMovieMotionHumanThrowObjectForm.Style}). The take varies
   * it within the style's spread, and a target the least of those angles
   * cannot reach is refused.
   */
  angle?: number;

  /**
   * How the prop turns in flight (`IAutoMovieProjectile.attitude`): along its
   * velocity for a javelin; `turns` for a knife, whose spin the act chooses.
   * Not composed yet (#4955): given, it is refused, and the prop keeps its
   * release rotation.
   */
  attitude?:
    | IAutoMovieProjectile.IAttitude
    | IAutoMovieMotionHumanThrowObjectLever.ITurns;

  /**
   * The implement held in the throwing hand that lengthens the arm: a sling, an
   * atlatl, the thrown prop leaving from its working point. Not composed yet
   * (#4955): given, it is refused, and the hand throws.
   */
  implement?: IAutoMovieMotionHumanThrowObjectLever.IImplement;
}
