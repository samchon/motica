import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanDefault } from "./IAutoMovieMotionHumanDefault";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanReach } from "./IAutoMovieMotionHumanReach";
import type { IAutoMovieMotionHumanVariation } from "./IAutoMovieMotionHumanVariation";

/**
 * Contracts of meeting a moving object and absorbing its momentum
 * (`AutoMovieMotionHumanIntercept`).
 */
export namespace IAutoMovieMotionHumanIntercept {
  /** An anchored ball taken at the stated cue into a worn glove pocket. */
  export interface IGloved<Instant extends string = IAutoMovieMotionHumanPhases.Instant> {
    /** The enclosing act's clock. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the worn pocket receives the ball. */
    time: Instant;

    /** The ball undergoing interception. */
    ball: string;

    /** The source playing's anchor, with exactly one launch of the ball. */
    partner: string;

    /** The worn glove model declaring its pocket. */
    glove: string;

    /** The hand the glove is worn on. */
    side: AutoMovieHumanSide;
  }

  /** Where to look for a meeting: the prop, the hands allowed and the window. */
  export interface ISolve {
    /** The moving prop. */
    prop: string;
    /** The hands that may meet it; both when absent. */
    sides?: readonly AutoMovieHumanSide[];
    /** The earliest second the meeting may fall at, since the action's start. */
    start: number;
    /** The latest second the meeting may fall at, since the action's start. */
    end: number;

    /**
     * The throwing action's anchor, whose launch record of the prop the catch
     * meets: the partner's pass, throw, kick or strike. A performer's subject
     * is not an anchor.
     */
    anchor: string;

    /**
     * A meeting second pinned by the law, since the action's start, instead of
     * the earliest; refused with `reach` when the object is beyond reach then.
     */
    time?: number;

    /** Report a pinned geometric miss on `partner`, using the launch anchor. */
    reachAxis?: "partner";

    /**
     * The prepared base that carries the receiver, such as a walk's or a run's
     * part. Each candidate second's reach is measured from the shoulder on it.
     * The palm's travel is counted relative to the carried body. The entry
     * posture when absent, or the carrier's under an overlay.
     */
    beneath?: IAutoMovieMotionHumanPreparedPart;
  }

  /** A solved meeting. */
  export interface IIntercept {
    /** The meeting second, since the action's start. */
    time: number;
    /** The meeting point, world metres. */
    point: IAutoMovieVector3;
    /** The hand that meets it. */
    side: AutoMovieHumanSide;
    /** The object's velocity at the meeting, world metres per second. */
    velocity: IAutoMovieVector3;

    /**
     * The hand's travel from its entry place to the meeting point, metres: an
     * aimed approach's reach. A carried posture measures the travel in the
     * root frame beneath the catch.
     */
    reach: number;

    /**
     * The object's width across the catching hand, metres: an aimed approach's
     * target width.
     */
    width: number;

    /**
     * The defaults the solve read (the reach margin), which the give's part
     * reports with its own.
     */
    defaults: readonly IAutoMovieMotionHumanDefault.IUse[];

    /**
     * The skill ranges the solve read (the aimed movement's time), which the
     * give's part reports.
     */
    variations: readonly IAutoMovieMotionHumanVariation.IUse[];
  }

  /**
   * A give: the hands carried along the incoming velocity and back after the
   * contact.
   *
   * @template Instant The instants the phases name.
   */
  export interface IGive<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The hands that give. */
    sides: readonly AutoMovieHumanSide[];
    /** The meeting the give follows. */
    intercept: IIntercept;
    /** The instant the give ends; the action's end when absent. */
    end?: Instant;
  }

  /**
   * A moving prop taken out of its flight (`AutoMovieMotionHumanIntercept.take`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ITake<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The moving prop. */
    prop: string;

    /** The hands that close on it, one or two; the meeting's when absent. */
    sides?: readonly AutoMovieHumanSide[];

    /** The meeting `solve` returned. */
    meeting: IIntercept;

    /** The hands start toward the meeting. */
    start: Instant;

    /** The catch; the phases place it on the meeting's second. */
    time: Instant;

    /** The give ends; the action's end when absent. */
    end?: Instant;

    /** Stages after the catch, the prop held; none when absent. */
    stages?: readonly IAutoMovieMotionHumanReach.IStage<Instant>[];
  }

  /** A pinned reception of one launched sphere by both palms. */
  export interface IPaired {
    /** The throwing action's anchor, whose launch carries the ball. */
    partner: string;
    /** The portable, drag-free ball with a spherical `grip` site. */
    ball: string;
    /**
     * Positive seconds after launch when both palms receive the ball.
     *
     * @exclusiveMinimum 0
     */
    intercept: number;
  }

  /**
   * A pinned reception of an anchored launch by one hand.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The selected hand takes the anchored launch at the requested flight second.
   * @evidence contracts/development/design.md#principled-representation The anchored prop and flight second share the existing paired reception contract.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The input supplies the authored cue durations without exposing the flight search or the reach fitter.
   */
  export interface ISingle extends IPaired {
    /** The hand that receives the ball. */
    hand: AutoMovieHumanSide;

    /** Seconds of anticipation before the contact. */
    anticipation: number;

    /** Seconds after the contact for accepting and securing the ball. */
    recovery: number;
  }

  /**
   * The prepared single-hand reception and its base.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The clock names the anticipation and contact boundaries in action seconds.
   * @evidence contracts/development/design.md#principled-representation The typed phase names are the ones the prepared take reads.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Ordinary authoring composes the parts directly.
   */
  export interface IPreparedSingle {
    /** The approach, anticipation and contact on one clock. */
    phases: IAutoMovieMotionHumanPhases<"start" | "approach" | "prepare" | "contact" | "end">;
    /** The entered or carried base. */
    base: IAutoMovieMotionHumanPreparedPart;
    /** The fitted hand and its capture receipt. */
    part: IAutoMovieMotionHumanPreparedPart;
  }

  /** The prepared two-palm reception and the base it takes over. */
  export interface IPreparedPaired {
    /** The approach, flight contact, give, carry and hold on one clock. */
    phases: IAutoMovieMotionHumanPhases<string>;
    /** The entered or carried base, with arm channels yielded to the part. */
    base: IAutoMovieMotionHumanPreparedPart;
    /** The fitted arms and digits, with a capture of the launch per palm. */
    part: IAutoMovieMotionHumanPreparedPart;
  }
}
