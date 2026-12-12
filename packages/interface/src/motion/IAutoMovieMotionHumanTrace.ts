import type { IAutoMovieMotionContactFreedom } from "./IAutoMovieMotionContactFreedom";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type {
  IAutoMovieMotionFrameTargetSite,
} from "./IAutoMovieMotionFrameTargetSite";
import type { IAutoMovieMotionHumanEffector } from "./IAutoMovieMotionHumanEffector";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanReach } from "./IAutoMovieMotionHumanReach";
import type { IAutoMovieMotionHumanTraceCircle } from "./IAutoMovieMotionHumanTraceCircle";
import type { IAutoMovieMotionHumanTracePolyline } from "./IAutoMovieMotionHumanTracePolyline";

/**
 * Contracts of an effector moved along a path (`AutoMovieMotionHumanTrace`):
 * writing, wiping, sawing, stirring, a sleeve drawn along an arm.
 */
export namespace IAutoMovieMotionHumanTrace {
  /** A path: points joined in order, or a circle. */
  export type IPath = IAutoMovieMotionHumanTracePolyline | IAutoMovieMotionHumanTraceCircle;

  /** A radius read from a site: half its affordance's aperture. */
  export interface IRadius {
    /** The site. */
    site: IAutoMovieMotionFrameTargetSite;
    /** What is read: the aperture's half. */
    measure: "radius";
  }

  /**
   * An effector moved along a path over a window.
   *
   * Use it for a held tool's tip with a held effector: a conductor's beat
   * figure timed by `ratios`, a pen, a bow's hair along a string. Give the
   * window from `AutoMovieMotionHumanTrace.length` at the stroke's speed.
   * Use it for a touchscreen swipe with a fingertip pad and a slab `contact`.
   *
   * @template Instant The instants the phases name.
   */
  export interface IAlong<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The point that follows the path: a hand surface, or a held prop's site. */
    effector: IAutoMovieMotionHumanEffector;

    /** The path. */
    path: IPath;

    /** The frame the path is expressed in, read at every second. */
    frame: IAutoMovieMotionFrameTarget;

    /**
     * The contact held while tracing (a slab for writing or wiping); none for
     * a passage in free space.
     */
    contact?: IAutoMovieMotionContactFreedom;

    /** The instant the effector starts along the path. */
    start: Instant;

    /** The instant it reaches the path's end. */
    end: Instant;

    /**
     * The share of the window, 0 to 1 and increasing, at which each of a
     * polyline's points is passed (a beat figure on its beats). A hand trace
     * requires a window that meets the hand's rate limits. When absent, a
     * hand uses its rate-limited timing and a tool uses constant path speed.
     */
    ratios?: readonly number[];

    /**
     * The elbow's bend along the path. The opening bend supplies the hint
     * when absent. A hand-surface trace keeps the rule on the arm that
     * displays the contact, subject to reach and clearance.
     */
    elbow?: IAutoMovieMotionHumanReach.IElbow;
  }

  /** Where a path starts, as a frame target an approach goal can take. */
  export interface IStart {
    /** The path. */
    path: IPath;
    /** Its frame. */
    frame: IAutoMovieMotionFrameTarget;
  }

  /** How long a path takes at a pace (`AutoMovieMotionHumanTrace.length`). */
  export interface ILength {
    /** The path. */
    path: IPath;
    /**
     * Its frame, read at the action's start for a circle's site radius and
     * its `near` start.
     */
    frame: IAutoMovieMotionFrameTarget;
    /**
     * The pace along the path, metres per second, positive: the law's own
     * cited pace, since a pen writing and a cloth wiping trace paths at
     * speeds an order of magnitude apart.
     *
     * @exclusiveMinimum 0
     */
    speed: number;
  }
}
