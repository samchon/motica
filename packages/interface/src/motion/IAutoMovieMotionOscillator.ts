import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * Contracts of a free, isotropic damped harmonic oscillator `x'' + 2ζω x' + ω²
 * x = 0` with `ω = 2π f`, read in closed form
 * (`AutoMovieEngineMotionOscillator`): a hand giving with a caught ball, a
 * sprung part settling after a knock, any displacement that springs back to
 * rest with damping.
 */
export namespace IAutoMovieMotionOscillator {
  /** A displacement from rest and its rate, per axis. */
  export interface IState {
    /** The displacement from rest, metres (or the caller's unit). */
    value: IAutoMovieVector3;

    /** Its rate, the same unit per second. */
    rate: IAutoMovieVector3;
  }

  /** The oscillator's natural frequency and damping. */
  export interface ISpring {
    /**
     * The undamped natural frequency, hertz; positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /**
     * The damping ratio, dimensionless and non-negative: below 1 it overshoots
     * rest and rings down, 1 is critical and above 1 creeps back without
     * overshoot.
     *
     * @minimum 0
     */
    damping: number;
  }

  /** A state advanced by a time. */
  export interface IAdvance extends ISpring {
    /** The state at the start. */
    state: IState;

    /**
     * Seconds since the start; non-negative.
     *
     * @minimum 0
     */
    time: number;
  }

  /** The initial position and velocity of one end of a free spring. */
  export interface IPairEnd extends IState {
    /**
     * The end's inertial mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;
  }

  /** A damped linear spring between two freely translating masses. */
  export interface IPair extends ISpring {
    /** The first mass's position in metres and velocity in metres per second. */
    first: IPairEnd;

    /** The second mass's position and velocity in the same world frame. */
    second: IPairEnd;

    /** The second position minus the first at rest, world metres. */
    restOffset: IAutoMovieVector3;
  }

  /** Both masses' positions in metres and velocities in metres per second. */
  export interface IPairSample {
    /** The first mass's state. */
    first: IState;

    /** The second mass's state. */
    second: IState;
  }

  /** A reciprocal spring response prepared from its initial state. */
  export interface IPairResponse {
    /** Upper bound in metres on the norm of the pair's rest-offset error. */
    extensionBound: number;

    /** Read both masses at finite, nonnegative elapsed seconds. */
    at(t: number): IPairSample;
  }

  /** A settling time asked of a spring. */
  export interface ISettling extends ISpring {
    /**
     * The share of the start the response's envelope must stay within, in (0,
     * 1): 0.02 for the usual 2 % settling time.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 1
     */
    share: number;
  }

  /**
   * The farthest excursion of an oscillator released from rest with a unit
   * rate: when it happens, and how far it goes per unit of initial rate.
   */
  export interface IPeak {
    /**
     * Seconds from the release to the excursion's turning point; positive.
     *
     * @exclusiveMinimum 0
     */
    time: number;

    /**
     * The displacement there per unit of initial rate, seconds (metres per
     * metre per second); positive.
     */
    reach: number;
  }
}
