import type { IAutoMovieCrowdAgent } from "./IAutoMovieCrowdAgent";

/**
 * Plan-time floor steering inputs and retained trajectory readers.
 * AutoMovieEngineMotionCrowd.steer admits positive agent radii and desired
 * speeds and nonempty goals; integrateMotionTrajectory admits the interval and
 * step for a nonempty crowd. Other geometry and law ranges remain caller
 * obligations.
 */
export namespace IAutoMovieSteerCrowd {
  /** What a pass is planned from. */
  export interface IProps {
    /**
     * Borrowed agents in reporting order; empty input returns empty trajectories and
     * contacts without running interval admission. Do not mutate agents during
     * planning.
     */
    agents: readonly IAutoMovieCrowdAgent[];

    /** What they steer round; none when absent. */
    obstacles?: readonly IAutoMovieCrowdAgent.IObstacle[];

    /** The first film second. */
    start: number;

    /** The last film second, after `start`. */
    end: number;

    /**
     * The integrator's step, seconds;
     * AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep() when
     * absent.
     */
    step?: number;

    /**
     * The law's relaxation time and horizon, seconds; iRELAXATIONi and
     * iHORIZONi when absent.
     */
    law?: IPropsLaw;

    /**
     * Optional planar overlap response for animated discs, adapted from
     * Helbing, Farkas and Vicsek (2000), equations 2 and 3. When omitted, the
     * pass uses each agent's desired speed and the ordinary steering law.
     */
    panic?: IPanic;
  }

  /** Added acceleration for overlapping discs or obstacle footprints. */
  export interface IPanic {
    /**
     * Nonnegative outward acceleration per metre of overlap, in s^-2.
     *
     * @minimum 0
     */
    body: number;

    /**
     * Nonnegative damping of relative tangential velocity per metre of
     * overlap, in (m s)^-1. For obstacles, velocity is their planar translation.
     *
     * @minimum 0
     */
    friction: number;

    /**
     * Positive desired speed in metres per second while active. Each agent's
     * existing cap still applies to its position rate.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /**
     * Activation in film seconds. Defaults to the pass start. An earlier
     * time applies from the pass start. At or after the pass end it has no effect.
     */
    start?: number;
  }

  /** The law object of {@link IProps}. */
  export type IPropsLaw = {
    /**
     * Positive finite response time in seconds for desired-velocity relaxation;
     * defaults to 0.5 seconds when law is absent. Not range-checked here.
     *
     * @exclusiveMinimum 0
     */
    relaxation: number;
    /**
     * Positive finite anticipation horizon in seconds for avoidance; defaults
     * to 3 seconds when law is absent. Not range-checked here.
     *
     * @exclusiveMinimum 0
     */
    horizon: number;
  };

  /** A planned pass. */
  export interface IResult {
    /** Each agent's trajectory, in the order given. */
    trajectories: readonly IAutoMovieCrowdAgent.ITrajectory[];

    /**
     * Overlaps observed at two consecutive trajectory knots, in detection
     * order, carrying their first knot's time and depth. The array is not
     * globally sorted by onset.
     */
    contacts: readonly IAutoMovieCrowdAgent.IContact[];

    /**
     * Last integrated knot before the earliest recorded persistent overlap.
     * Null when the overlap starts at the opening knot.
     */
    overlapPrefixEnd?: number | null;
  }
}
