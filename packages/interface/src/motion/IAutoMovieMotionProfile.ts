import type { IAutoMovieMotionProfileBraked } from "./IAutoMovieMotionProfileBraked";
import type { IAutoMovieMotionProfileDamped } from "./IAutoMovieMotionProfileDamped";
import type { IAutoMovieMotionProfileJerkLimited } from "./IAutoMovieMotionProfileJerkLimited";
import type { IAutoMovieMotionProfileMinimumJerk } from "./IAutoMovieMotionProfileMinimumJerk";
import type { IAutoMovieMotionProfilePendulum } from "./IAutoMovieMotionProfilePendulum";
import type { IAutoMovieMotionProfileTrapezoid } from "./IAutoMovieMotionProfileTrapezoid";

/**
 * How one joint's value goes from one travel to another over film seconds: a
 * closed form of time, never a stepped simulation, for any entity's revolute,
 * continuous or prismatic joint.
 *
 * `minimum-jerk` is the default for a hand-driven part (Flash and Hogan 1985).
 * `trapezoid` caps rate and acceleration, and `jerk-limited` (the seven-segment
 * S-curve of elevator and machine practice) also caps jerk. `damped` closes a
 * door on its closer, critically damped at `frequency` Hz. `pendulum` swings a
 * hung body from a release at rest under gravity, exact at any amplitude below
 * the inverted balance, by the Jacobi elliptic functions evaluated through the
 * arithmetic-geometric mean. `braked` launches a run at a speed and brakes it
 * evenly to rest, as a gun recoils.
 *
 * Values are in the joint's unit (degrees for a revolute or continuous joint,
 * metres for a prismatic one) and seconds are film seconds. Before its start a
 * profile holds its first value at rest. The engine's
 * `AutoMovieEngineMotionProfile.prepare` admits a profile and plans it.
 */
export type IAutoMovieMotionProfile =
  | IAutoMovieMotionProfileMinimumJerk
  | IAutoMovieMotionProfileTrapezoid
  | IAutoMovieMotionProfileJerkLimited
  | IAutoMovieMotionProfileDamped
  | IAutoMovieMotionProfilePendulum
  | IAutoMovieMotionProfileBraked;
/** The hung body, sampled state and plan of a profile. */
export namespace IAutoMovieMotionProfile {
  /** A body hung on a hinge, as the pendulum equation reads it. */
  export interface IBody {
    /**
     * The moment of inertia about the hinge's axis, kg m squared, positive.
     *
     * @exclusiveMinimum 0
     */
    moment: number;

    /**
     * The swinging mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * The centre of mass's distance from the hinge's axis, projected square to
     * the axis and to the horizontal, metres, positive: the lever gravity turns
     * it by.
     */
    arm: number;

    /**
     * The joint's value at which the body hangs at rest, its centre of mass
     * lowest, degrees.
     */
    rest: number;
  }

  /** A profile's value and its time derivatives at one film second. */
  export interface IState {
    /** The value, in the joint's unit. */
    value: number;

    /** Its rate, the joint's unit per second. */
    rate: number;

    /** Its acceleration, the joint's unit per second squared. */
    acceleration: number;
  }

  /**
   * A profile admitted and planned once, sampled as a pure function of film
   * seconds.
   */
  export interface IPlan {
    /** The profile planned. */
    profile: IAutoMovieMotionProfile;

    /** The film second the motion begins. */
    start: number;

    /**
     * The film second the value comes to rest at its last value; infinity for a
     * `damped` or `pendulum` profile, which never settles exactly.
     */
    end: number;

    /**
     * The state at a film second: the first value at rest before `start`, the
     * last at rest after `end`.
     */
    at(t: number): IAutoMovieMotionProfile.IState;
  }
}
