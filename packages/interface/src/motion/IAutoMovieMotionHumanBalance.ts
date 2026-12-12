import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionHumanBalanceForce } from "./IAutoMovieMotionHumanBalanceForce";
import type { IAutoMovieMotionHumanBalanceLoad } from "./IAutoMovieMotionHumanBalanceLoad";
import type { IAutoMovieMotionHumanBalanceWeight } from "./IAutoMovieMotionHumanBalanceWeight";
import type { IAutoMovieMotionHumanBalanceWindow } from "./IAutoMovieMotionHumanBalanceWindow";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";

/**
 * A balancing shift an action computes only when given; absent on the params,
 * none is computed. Each field absent takes the law's recommendation
 * (`IAutoMovieMotionHumanActionLaw.balance`). Without a recommendation, the
 * weight is 1 and the ramp durations are zero. A missing part or bound is
 * refused by field name.
 *
 * Absent, nothing physical is computed: no balance shift, no centre-of-mass
 * loop, no balance solve and no integration, and the posture is the law's own
 * kinematic one; a law's studied compensation lives in its key poses. Given,
 * the law computes a correction for the chosen part on its eligible support
 * phase. A constrained contact can require a numerical fit. The prepared weight
 * scales the correction between the two instants. Such terms stay off a posed
 * character until asked, and a simulation pays every step, substep and
 * solver iteration of its interval where a posed instant pays one read. Its
 * bounds are events, not shares of the action (laws/law-design.md: other work
 * addresses an action through its named events, because a fraction breaks when
 * the duration changes with the body), resolved as the scheduled instants are.
 */
export interface IAutoMovieMotionHumanBalance {
  /** The part moved to keep the centre of mass over the support. */
  by?: IAutoMovieMotionHumanBalance.Part;

  /**
   * The share of the needed shift applied, from 0 to 1. Defaults to 1 after the
   * law's recommendation.
   *
   * @minimum 0
   * @maximum 1
   */
  weight?: number;

  /** The instant it starts. */
  from?: IAutoMovieMotionHumanBalance.IBound;

  /** The instant it ends. */
  to?: IAutoMovieMotionHumanBalance.IBound;

  /**
   * The blend durations inside the bounds. By default the weight takes effect
   * at the bounds.
   */
  ramp?: IAutoMovieMotionHumanBalance.IRamp;
}

/** Companion types of {@link IAutoMovieMotionHumanBalance}. */
export namespace IAutoMovieMotionHumanBalance {
  /** A posture whose support polygon is asked (`AutoMovieMotionHumanBalance.support`). */
  export interface ISupportProps {
    /** The posture. */
    posture: IAutoMovieMotionHumanPosture;
  }

  /** A support polygon: the convex hull of the bearing contacts. */
  export interface IPolygon {
    /** The hull's points, world metres, in order. */
    points: IAutoMovieVector3[];
  }

  /** A posture whose centre of mass is asked. */
  export interface ICentre {
    /** The posture. */
    posture: IAutoMovieMotionHumanPosture;
    /** The centre of mass's velocity, world metres per second; at rest when absent. */
    velocity?: IAutoMovieVector3;
  }

  /** A centre of mass and its extrapolation (Hof, Gazendam and Sinke 2005). */
  export interface ICentred {
    /** The centre of mass, world metres. */
    centre: IAutoMovieVector3;
    /** The extrapolated centre `x + v / omega`, world metres. */
    extrapolated: IAutoMovieVector3;
    /**
     * The linear inverted pendulum's eigenfrequency `sqrt(g / l)`, radians per
     * second, where `l` is the centre's height above the mean height of the
     * bearing soles (Kajita et al. 2001).
     */
    omega: number;
  }

  /**
   * A one-parameter family of postures to poise over a point
   * (`AutoMovieMotionHumanBalance.poise`): a body folded over a ridge, its
   * trunk and legs hanging on either side.
   */
  export interface IPoise {
    /**
     * The posture at a share of the family, world metres; its centre of mass
     * must move monotonically along `axis` as the share grows from 0 to 1.
     *
     * @param share The share, in [0, 1].
     * @returns The posture.
     */
    posture: (share: number) => IAutoMovieMotionHumanPosture;

    /** The point the centre of mass must lie over, world metres. */
    over: IAutoMovieVector3;

    /**
     * The horizontal direction along which the centre is matched to `over`,
     * world; any length but zero.
     */
    axis: IAutoMovieVector3;
  }

  /** The poised member of a family. */
  export interface IPoised {
    /**
     * The share whose centre of mass lies over the point, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    share: number;

    /** The posture at that share, world metres. */
    posture: IAutoMovieMotionHumanPosture;
  }

  /** A posture whose balance is measured (`AutoMovieMotionHumanBalance.measure`). */
  export interface IMeasure {
    /** The posture, world metres. */
    posture: IAutoMovieMotionHumanPosture;
    /** The centre of mass's velocity, world metres per second; at rest when absent. */
    velocity?: IAutoMovieVector3;
    /**
     * A displacement of the centre of mass to judge over the same support,
     * world metres: a weight shift tested before it is made. Its vertical
     * part changes the pendulum's length. No shift when absent.
     */
    shift?: IAutoMovieVector3;
  }

  /** A posture's balance in one reading. */
  export interface IMeasured extends ICentred {
    /** The bearing soles' convex hull seen from above, world metres. */
    support: IPolygon;
    /**
     * Metres from the extrapolated centre to the support's nearest edge,
     * positive inside and negative outside: the margin of stability (Hof,
     * Gazendam and Sinke 2005); the static margin at rest.
     */
    margin: number;
    /**
     * Metres the centre lies ahead of the support's middle along the
     * posture's heading, negative behind.
     */
    offset: number;
  }

  /**
   * A correction toward the bearing soles' support between two instants.
   * The correction uses the static centre of mass. Use
   * `AutoMovieMotionHumanBalance.measure` with velocity to read the
   * extrapolated centre before choosing a step or other response.
   *
   * @template Instant The instants the phases name.
   */
  export interface IKeep<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** What shifts to keep it: the hips or the trunk; the hips when absent. */
    by?: Part;
    /** The instant the balance is first kept. */
    start: Instant;
    /** The instant it is last kept. */
    end: Instant;
    /** Never present: an instant window names no declared window. */
    window?: never;
  }

  /**
   * The centre kept over the support across a law's declared physical window
   * (`IAutoMovieMotionHumanActionLaw.balance` resolved on the occurrence),
   * with that window's part, weight and ramps.
   */
  export interface IKeepWindow {
    /** The declared window, action seconds; nothing is kept when null. */
    window: Window;
    /** Never present: a declared window names no phases. */
    phases?: never;
  }

  /** A force leaned into. */
  export type IForce =
    | IAutoMovieMotionHumanBalanceLoad
    | IAutoMovieMotionHumanBalanceForce
    | IAutoMovieMotionHumanBalanceWeight;

  /**
   * A sustained force leaned into over a window.
   *
   * @template Instant The instants the phases name.
   */
  export interface ILeanInto<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The force. */
    force: IForce;
    /** The instant the lean starts. */
    start: Instant;
    /** The instant it ends. */
    end: Instant;
    /**
     * What leans: the whole body over the ankles (`root`, the hips carried
     * along the floor), or the trunk tipped about the hips (`trunk`, the
     * head, arms and trunk leaning away from a load held at the side or
     * before the body); `root` when absent.
     */
    by?: "root" | "trunk";
  }

  /** A closed interval in seconds on the prepared action clock. */
  export interface IInterval {
    /** First action second. */
    start: number;
    /** Last action second. */
    end: number;
  }

  /** A placed balance window or null where the action applies none. */
  export type Window = IAutoMovieMotionHumanBalanceWindow | null;

  /**
   * Minimum-jerk blends at the two ends of a balance window, measured in
   * seconds. When their sum exceeds the window, both are shortened by the same
   * factor.
   */
  export interface IRamp {
    /**
     * Seconds from the opening bound to full weight, nonnegative.
     *
     * @minimum 0
     */
    in: number;

    /**
     * Seconds from full weight down to zero at the closing bound, nonnegative.
     *
     * @minimum 0
     */
    out: number;
  }

  /**
   * A posture's whole-body centre of mass and the support points of its feet
   * (the bearing outline of each), world metres: what a balance reading judges
   * the body's balance by.
   */
  export interface ISupport {
    /**
     * Whole-body centre of mass of the supplied posture in world metres; not
     * the support polygon's centre.
     */
    centre: IAutoMovieVector3;

    /** World-space support points in metres, used to judge the body's balance. */
    points: IAutoMovieVector3[];
  }

  /** The part a balancing shift moves. */
  export type Part = "hips" | "trunk";

  /** An instant named by an event, as the scheduled instants name theirs. */
  export interface IBound {
    /** The action or cue whose event it is; this action when absent. */
    of?: string;

    /** The event's name; `start` and `end` name the action's own ends. */
    event: string;

    /** Zero-based occurrence of a repeated event; 0 when absent. */
    index?: number;

    /** Signed seconds added to the event's instant; 0 when absent. */
    offset?: number;
  }
}
