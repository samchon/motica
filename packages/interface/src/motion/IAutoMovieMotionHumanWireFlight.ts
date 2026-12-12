import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * A body flown on wires along an authored path that ignores gravity: a
 * superhero's flight, a wuxia leap, a levitation (wire work in Hong Kong action
 * cinema, David Bordwell, Planet Hong Kong, 2nd ed., 2011).
 *
 * The root travels from where the action starts through `via` to `to` on one
 * minimum-jerk profile over `duration`, so it leaves and arrives at rest. The
 * default `polyline` route is straight between the points. A `curve` route
 * passes every point on one continuous curve. The body holds its flight shape:
 * `superman` horizontal and face down along the travel, `hover` upright,
 * `seated` with the hips and knees folded, `stride` in a running stride in the
 * air. It faces along its horizontal travel. The path carries no gravity
 * check.
 *
 * Contact is truthful. Feet planted at the start stay planted while the wire
 * takes the weight, until the `release` cue. A flight whose `to` is the quiet
 * standing height over the level floor arrives at rest at the `land` cue, a
 * lift share before its end, and both feet then stand planted on the floor. Any
 * other end leaves the body in the air with no support: the `arrive` cue marks
 * it, there is no `land`, and a following `stand` is refused. Continue from
 * there with another flight or a `wireArrest`. The legacy `takeoff` cue stays
 * at the start, where the wire begins to take the weight.
 *
 * `hold` hovers in place and `steps` push off virtual supports in the air. Both
 * shape the authored route and timing only: they create no world geometry and
 * no physical support.
 */
export namespace IAutoMovieMotionHumanWireFlight {
  /** The body's shape in the air. */
  export type Shape = "superman" | "hover" | "seated" | "stride" | "limp";

  /** A hand or a foot that touches a surface in the air. */
  export type Part = "leftHand" | "rightHand" | "leftFoot" | "rightFoot";

  /**
   * How the root travels between its points. `polyline` runs straight between
   * them and may turn abruptly at a waypoint. `curve` runs on a centripetal
   * Catmull-Rom curve through every point, so its direction of travel is
   * continuous at each waypoint.
   */
  export type Route = "polyline" | "curve";

  /** A foot that pushes off a virtual support in the air. */
  export type StepFoot = "leftFoot" | "rightFoot";

  /** Parameters. */
  export interface IParams {
    /** Where the root ends, world metres: its height above the floor included. */
    to: IAutoMovieVector3;

    /** Points the root passes on the way, world metres; none when absent. */
    via?: IAutoMovieVector3[];

    /**
     * How long the flight takes, seconds; positive. The root keeps one
     * minimum-jerk profile, so its speed peaks at 1.875 times the mean, the
     * path length over this, and starts and ends at rest. A 10 m flight in 4 s
     * averages 2.5 m/s and peaks at 4.7 m/s.
     */
    duration: number;

    /**
     * The body's shape in the air; `hover` when absent. `limp` is a lifted body
     * whose limbs hang under gravity.
     */
    shape?: Shape;

    /**
     * Surfaces a hand or a foot meets on the way, as a wuxia runner's foot
     * meets a wall; none when absent.
     */
    touches?: ITouch[];

    /** How the root travels between its points; `polyline` when absent. */
    route?: Route;

    /**
     * Hover in place for the whole `duration`: the root stays where the action
     * starts, so `to` must be that point and `via` must be empty. Absent, the
     * route needs a length.
     */
    hold?: true;

    /**
     * Steps on air, in time order; none when absent. Each lifts the root above
     * the route over its own interval and names it with `step<n>` and
     * `step<n>End` cues, counted from 1.
     */
    steps?: IAirStep[];
  }

  /**
   * One step on air: a foot pushes down on a virtual support with no world
   * geometry. The leg straightens under the body at `at`. The root rises by
   * `rise` above the route at a quarter of a 0.4 s step (provisional) and eases
   * back by its end, and the leg folds again as the root peaks.
   */
  export interface IAirStep {
    /** The stepping foot. */
    foot: StepFoot;

    /**
     * When the foot meets the virtual support, as a share of the flight in (0,
     * 1).
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 1
     */
    ratio: number;

    /**
     * The root's rise above the route, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    rise: number;
  }

  /**
   * One touch of a surface in the air: an ordinary contact with the named
   * surface at a share of the flight.
   */
  export interface ITouch {
    /** The touching hand or foot. */
    part: Part;

    /** The surface point it meets. */
    target: IAutoMovieMotionTarget;

    /**
     * When, as a share of the flight in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    ratio: number;
  }

  /**
   * An arrested fall: the body falls free from where it stands raised, the wire
   * takes it and stops it above the ground within a bounded deceleration, then
   * lowers it to stand.
   */
  export interface IArrest {
    /** How far the body falls free before the wire takes it, metres; positive. */
    drop: number;

    /**
     * The root's height above the floor where the wire holds it still, metres;
     * at least zero.
     */
    stop: number;

    /**
     * The most deceleration the wire applies, metres per second squared; twice
     * standard gravity (19.6 m/s2) when absent.
     */
    deceleration?: number;

    /**
     * How long the wire takes to lower the body to the floor, seconds; 1 when
     * absent.
     */
    duration?: number;
  }
}
