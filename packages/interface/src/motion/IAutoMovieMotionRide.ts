import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieMotionFrameSample } from "./IAutoMovieMotionFrameSample";

/**
 * A base carried by a moving site: a rider on a saddle, a driver on a seat, a
 * passenger on a deck, a dog in a car, a crate on a truck's bed
 * (`AutoMovieEngineMotionRide.prepareBase`).
 *
 * The carried root is the site's frame composed with the root's offset on it,
 * and its trunk inclines against the site's horizontal acceleration by the
 * inverted pendulum's balance angle `atan(a_h / g)`, scaled by how much of it
 * the carried body responds with.
 */
export namespace IAutoMovieMotionRide {
  /** A carried base at one film second. */
  export interface IBase {
    /** The carrying site's frame and motion at the second. */
    site: IAutoMovieMotionFrameSample;

    /** The carried root's frame in the site's frame, metres. */
    offset: IAutoMovieRigidTransform;

    /**
     * The share of the balance angle the body leans by, in [0, 1]: 1 leans
     * fully into the acceleration, 0 rides rigidly with the site.
     *
     * @minimum 0
     * @maximum 1
     */
    share: number;

    /**
     * Gravity's magnitude, metres per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    gravity: number;
  }

  /** The carried base at the second. */
  export interface IResult {
    /** The carried root's world frame, metres, before any lean. */
    root: IAutoMovieRigidTransform;

    /**
     * The lean as a world rotation about the horizontal axis square to the
     * acceleration, tipping the body's up toward the acceleration; identity
     * when the site does not accelerate horizontally.
     */
    lean: IAutoMovieQuaternion;

    /**
     * The lean's angle, degrees, at least 0.
     *
     * @minimum 0
     */
    angle: number;
  }
}
