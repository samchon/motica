import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * A basketball dunk from the take-off plant: the body loads on the planted foot
 * or feet, leaps, carries the ball above the ring and throws it down through
 * it, hangs from the ring for a moment, lets go and lands.
 *
 * The dunk enters at the plant that ends the approach, the ball held as the
 * gather left it: in both hands for a two-hand dunk, in the dunking hand for
 * one. The approach run and the gather step are the actions before it (a `run`,
 * a catch or a dribble's gather), cut into the dunk at that plant.
 *
 * The hoop is a basketball hoop entity whose ring publishes `rim`, `rimLeft`,
 * `rimRight` and `rimOpening` (`AutoMovieArchetypeBasketballHoop`). One hand
 * hooks `rim`; two hands hook `rimLeft` and `rimRight`. The body hangs with the
 * arms straight below the ring, so the leap must lift the hands from their
 * reach at the plant to the ring; a performer whose jump cannot is refused.
 *
 * Events: `takeoff`, `release` (the ball leaves the hands above the ring),
 * `grab` (the hands close on the ring), `letGo`, `land`.
 *
 * The performer's skill changes the feasible jump rise, the preferred clearance
 * above the rim, and the landing stance. Give a reachable hoop height for the
 * body and its skill. The jump and drop follow gravity and keep their solved
 * times when `manner` changes the load and recovery.
 */
export namespace IAutoMovieMotionHumanDunk {
  /** Parameters. */
  export interface IParams {
    /** The ball's prop subject, held as the dunk enters. */
    ball: string;

    /** The hoop's entity subject. */
    hoop: string;

    /** How many hands dunk and hang: 1 or 2; 2 when absent. */
    hands?: 1 | 2;

    /**
     * The dunking hand of a one-hand dunk, and the side the body leads with;
     * `right` when absent.
     */
    hand?: AutoMovieHumanSide;

    /**
     * How the body leaves the floor: `jump-stop`, off both feet; `stride`, off
     * one foot with the other knee driven up. `jump-stop` when absent.
     */
    gather?: "jump-stop" | "stride";

    /**
     * The take-off foot of a `stride` gather; the foot opposite the dunking
     * hand when absent, as a right-handed player takes off from the left.
     */
    takeoff?: AutoMovieHumanSide;

    /**
     * Seconds the hands hold the ring after the ball goes through, at least
     * 0.1, a slap of the ring; 0.4 when absent.
     *
     * @minimum 0.1
     */
    hang?: number;

    /**
     * Timing and style of the load and the recovery. The flights, the authored
     * hang and the ball's arrival through the opening keep their own clocks.
     */
    manner?: IAutoMovieMotionManner;
  }
}
