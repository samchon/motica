import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieCrowdAgentAgentContact } from "./IAutoMovieCrowdAgentAgentContact";
import type { IAutoMovieCrowdAgentObstacleContact } from "./IAutoMovieCrowdAgentObstacleContact";

/**
 * One agent of a plan-time crowd steering pass
 * (`AutoMovieEngineMotionCrowd.steer`): a disc on the floor that heads for its
 * goals at its own desired speed and avoids the others and the obstacles.
 *
 * Positions are world metres on the floor plan (`y` is not read), speeds metres
 * per second, times film seconds. Nothing in it names a person: a walker, a
 * horse or a cart is an agent with its own radius and speed.
 * AutoMovieEngineMotionCrowd.steer checks positive radius and speed and a
 * nonempty goal list. Maximum >= speed and herding in [0, 1] are caller
 * premises, not additional admission checks.
 */
export interface IAutoMovieCrowdAgent {
  /** Where it stands at the pass's first second, world metres. */
  at: IAutoMovieVector3;

  /**
   * Where it heads: one point, or points passed in order, the last its
   * destination; world metres. Steering avoids only what is near, so a goal
   * behind walls takes the waypoints `AutoMovieEngineBuiltRoute.plan` returns
   * for the agent's radius.
   */
  goal: IAutoMovieVector3 | readonly IAutoMovieVector3[];

  /**
   * Its disc's radius, metres, positive: half a walker's shoulder breadth.
   *
   * @exclusiveMinimum 0
   */
  radius: number;

  /**
   * Its desired speed, metres per second, positive.
   *
   * @exclusiveMinimum 0
   */
  speed: number;

  /**
   * The fastest it may go, metres per second, at least `speed`; 1.3 times
   * `speed` when absent (Helbing and Molnar 1995).
   */
  maximum?: number;

  /** The film second it sets off; it stands still before. */
  start: number;

  /**
   * Its herding share in [0, 1]: the weight of its neighbours' mean heading
   * against its own (Helbing, Farkas and Vicsek 2000); 0 when absent.
   *
   * @minimum 0
   * @maximum 1
   */
  herding?: number;
}

/** Obstacle inputs and trajectory/contact outputs of the planar crowd steering pass. */
export namespace IAutoMovieCrowdAgent {
  /** An obstacle's placement at one film second. */
  export interface IObstaclePlacement {
    /**
     * World translation in metres; y is ignored. Sampling includes 0.0005
     * seconds before and after queried times for velocity.
     */
    position: IAutoMovieVector3;

    /** Yaw in degrees from world +Z toward +X. */
    yaw: number;
  }

  /** A planned trajectory read at one film second. */
  export interface ITrajectorySample {
    /** Fresh world position in metres, with y = 0. */
    position: IAutoMovieVector3;

    /**
     * Fresh planar velocity state in metres/second, with y = 0; this
     * force-integrated state can differ from the avoidance-projected position
     * derivative.
     */
    velocity: IAutoMovieVector3;
  }

  /** What a contact's agent overlapped, selected by `kind`. */
  export type IContactOther =
    | IAutoMovieCrowdAgentAgentContact
    | IAutoMovieCrowdAgentObstacleContact;

  /** Something the agents steer round. */
  export interface IObstacle {
    /**
     * A convex footprint's corners in order: world metres without a motion, its
     * own frame (x to its left, z ahead) with one; `y` is not read.
     */
    footprint: readonly IAutoMovieVector3[];

    /**
     * Pure placement at a film second: world position in metres and yaw in
     * degrees. The footprint stays fixed in world space when absent. The reader
     * also samples neighbouring instants to estimate velocity. It is called
     * synchronously during planning, can be called repeatedly, and must not
     * mutate the obstacle. Exceptions abort the pass. Completed trajectory readers
     * sample stored integration data without calling motion.
     */
    motion?: (t: number) => IObstaclePlacement;
  }

  /** One agent's planned trajectory. */
  export interface ITrajectory {
    /**
     * World position in metres and velocity in metres per second at a film
     * second, held at the pass's ends outside it. The reader retains the
     * planned trajectory and slot mapping until the trajectory is released; each
     * call returns new position and velocity records.
     */
    at: (t: number) => ITrajectorySample;

    /**
     * The first second it stands within its radius of its destination, or null
     * when it does not arrive within the pass.
     */
    arrival: number | null;
  }

  /**
   * Two discs, or a disc and an obstacle, observed overlapping at two
   * consecutive trajectory knots.
   */
  export interface IContact {
    /** The first agent's index. */
    agent: number;

    /** What it overlapped: another agent, or an obstacle, by index. */
    other: IContactOther;

    /**
     * Film time of the first observed overlapping knot, rather than an
     * interpolated exact collision onset.
     */
    time: number;

    /** How deep they overlapped there, metres. */
    depth: number;
  }
}
