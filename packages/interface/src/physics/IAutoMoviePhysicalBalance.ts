import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieFootfallPattern } from "./IAutoMovieFootfallPattern";
import type { IAutoMoviePhysicalSupportPatch } from "./IAutoMoviePhysicalSupportPatch";

/** Capture-point assessment and a possible generic support-step request. */
export namespace IAutoMoviePhysicalBalance {
  /** A prediction remains separate from the observed simulation outcome. */
  export interface IResult {
    /** Stable support, reachable recovery, or predicted loss of recovery. */
    state: "supported" | "recovery" | "unrecoverable";

    /** Horizontal COM plus velocity/sqrt(g/height), world metres. */
    capturePoint: IAutoMovieVector3;

    /** Actual convex support hull. */
    polygon: IAutoMovieVector3[];

    /**
     * Distance to the horizontal support hull in metres; zero inside, Infinity
     * for no hull.
     */
    outside: number;

    /**
     * Distance to the hull shrunk by the input's `inset`, metres, the support
     * the trigger reads; zero inside, Infinity for no hull. `assess` always
     * gives it; a hand-built prediction may leave it out.
     */
    beyond?: number;

    /** Recovery request goes back to the step planner; absent otherwise. */
    step?: IResultStep;
  }

  /** The step object of {@link IResult}. */
  export interface IResultStep {
    /**
     * Supported endpoint chosen by these keys in order: whether its step
     * captures, and whether its remaining supports hold the commanded centre of
     * pressure. Then it prefers a limb other than the last landed one, the
     * shortest travel, the lead along the capture direction and the footfall
     * phase.
     */
    bone: string;

    /** Proposed support-point position in world metres on the floor plane. */
    target: IAutoMovieVector3;

    /**
     * The swing's own time to the target, seconds, after its unloading ramp;
     * absent without a `swing` timing.
     */
    duration?: number;

    /**
     * Whether this one step captures the body (Koolen et al., Eq. 25). A step
     * is asked for either way, and the body steps again if it does not. Absent
     * without a `swing` timing.
     */
    viable?: boolean;

    /**
     * How far past its new support the capture point lies at landing, metres:
     * zero for a capturing step. A step that does not capture is the one that
     * leaves it least past. Viability is soft and its violation minimized
     * (Khadiv et al. 2017, Section III-B). Absent without a `swing` timing.
     */
    violation?: number;

    /**
     * The diagonal partner a four-support body steps with this limb when no
     * single limb's step both captures and can be unloaded at once. Both feet
     * move by the same displacement while the other diagonal holds the centre
     * of pressure (Chen et al. 2022, Section 2.1, Example 1). Absent for a
     * single step.
     */
    pair?: IResultStepPair;
  }

  /**
   * The diagonal partner limb that steps with the proposed one by the same
   * displacement.
   */
  export interface IResultStepPair {
    /** The partner's supported endpoint. */
    bone: string;

    /** Its proposed support-point position, world metres on the floor plane. */
    target: IAutoMovieVector3;
  }

  /**
   * Choose the reachable recovery support leading along the capture direction,
   * then by travel distance, then declared footfall phase.
   */
  export interface IAssessInput {
    /** Finite actual centre of mass in world metres. */
    center: IAutoMovieVector3;

    /**
     * Finite actual COM velocity in world metres per second; vertical component
     * is admitted but unused.
     */
    velocity: IAutoMovieVector3;

    /**
     * Positive finite downward acceleration magnitude in metres per second
     * squared.
     *
     * @exclusiveMinimum 0
     */
    gravity: number;

    /**
     * Finite world support-plane height in metres; nonpositive COM height is
     * unrecoverable.
     */
    floor: number;

    /**
     * Borrowed actual support patches and endpoints; empty yields an
     * unrecoverable result.
     */
    supports: IAutoMoviePhysicalSupportPatch[];

    /**
     * Borrowed limb identities, tie-breaking phases and minimum remaining
     * support count.
     */
    pattern: IAutoMovieFootfallPattern;

    /**
     * Positive finite maximum horizontal endpoint travel in metres; invalid
     * limits throw.
     *
     * @exclusiveMinimum 0
     */
    maximumStep: number;

    /**
     * Finite nonnegative outside-hull distance still accepted as supported, in
     * metres.
     */
    margin: number;

    /**
     * Bone ids unavailable for a recovery request; their patches still
     * contribute support.
     */
    unavailable: readonly string[];

    /**
     * Seconds a recovery step takes to land. The capture point keeps diverging
     * from the remaining supports' centre of pressure while the limb swings.
     * The step therefore targets where it will be on landing. Absent or zero
     * targets the instantaneous capture point.
     */
    swingDuration?: number;

    /**
     * The recovery step's timing from the leg, chosen with its place. Given,
     * it replaces `swingSeconds`.
     *
     * A step over distance d bears its share after `ramp + sqrt(max(5.77 d,
     * CLEARANCE h) / acceleration) + landing - elapsed` seconds, at least 0.
     * The square root is the earliest minimum-jerk transfer with a clearance,
     * at rest at both ends (Khadiv et al. 2017, Section III-B). The remaining
     * supports hold the centre of pressure during the landing ramp-in (Herzog
     * et al. 2016, Section 5.3). The step targets where the capture point will
     * be once the foot bears.
     */
    swing?: IAssessInputSwing;

    /**
     * The centre of pressure the stance commands now, world metres. Among
     * equally viable steps, a limb whose remaining supports already hold it can
     * be unloaded at once and ranks first. Absent ranks none so.
     */
    pressure?: IAutoMovieVector3;

    /**
     * How far inside each support outline the stance holds its centre of
     * pressure, metres. The capture point needs a step once it leaves the
     * outline shrunk by it. While a limb swings, the remaining supports hold
     * their centre of pressure on their shrunken outline. Absent or zero reads
     * the outlines as they are.
     */
    inset?: number;

    /**
     * The limb that landed last: another limb leading the capture point steps
     * before it again.
     */
    recent?: string;

    /**
     * The capture point's shift for the body's angular momentum, world metres
     * (`AutoMovieEnginePhysicalStanceSwing.spin`); absent leaves it at the
     * pendulum's.
     */
    spin?: IAutoMovieVector3;

    /**
     * The body's heading on the floor, world: the side a stepping limb keeps is
     * across it; absent takes the capture point's direction.
     */
    heading?: IAutoMovieVector3;

    /**
     * Whether a step is asked for even with the capture point inside, as when
     * the trunk is about to tip past its range.
     */
    force?: boolean;

    /**
     * A diagonal pair under way, its lead's endpoint first: only that pair is
     * planned again, by the rules it was chosen with.
     */
    pair?: readonly [string, string];
  }

  /**
   * A recovery step's timing from the leg. The assessment ignores the timing
   * unless `acceleration` is positive and the other values are nonnegative.
   */
  export interface IAssessInputSwing {
    /** Unloading ramp before the foot lifts, seconds. */
    ramp: number;

    /** Peak acceleration bound of the swing, metres per second squared. */
    acceleration: number;

    /** Swing clearance, metres. */
    height: number;

    /** Seconds already spent by a swing under way; absent counts none. */
    time?: number;

    /**
     * Ramp-in after touchdown before the landed foot bears its share, seconds;
     * absent counts none.
     */
    landing?: number;
  }
}
