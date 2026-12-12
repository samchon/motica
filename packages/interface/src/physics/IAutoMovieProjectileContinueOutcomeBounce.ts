import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieProjectileContinue } from "./IAutoMovieProjectileContinue";

/** The `kind: "bounce"` variant of `Outcome`. */
export interface IAutoMovieProjectileContinueOutcomeBounce {
  /** It rebounds. */
  kind: "bounce";

  /**
   * Newton's coefficient of restitution of the normal speed, 0 to 1.
   *
   * @minimum 0
   * @maximum 1
   */
  restitution: number;

  /** Coulomb's friction coefficient of the contact. */
  friction: number;

  /**
   * The struck surface's velocity at the contact, world metres per second: a
   * moving hand, a swung bat. Restitution and friction act on the
   * projectile's velocity relative to it, so the rebound leaves the surface
   * whichever way it moves. At rest when absent.
   */
  surface?: IAutoMovieVector3;

  /**
   * The projectile as a ball turning about its centre, whose spin takes up
   * part of the contact's sliding; a particle that does not turn when
   * absent.
   */
  ball?: IAutoMovieProjectileContinue.IBall;

  /**
   * Roll instead once a rebound rises less than `radius`, at the rolling
   * resistance `resistance`.
   */
  roll?: IAutoMovieProjectileContinue.IOutcomeBounceRoll;
}
