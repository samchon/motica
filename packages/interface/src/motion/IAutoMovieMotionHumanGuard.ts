import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieMotionHumanActionKey } from "./AutoMovieMotionHumanActionKey";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanEffector } from "./IAutoMovieMotionHumanEffector";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanVariation } from "./IAutoMovieMotionHumanVariation";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";
import type { IAutoMovieMotionTargetShadow } from "./IAutoMovieMotionTargetShadow";

/**
 * The fighting stance taken and held: from whatever the performer stands in,
 * each foot steps to its stance place in turn (the rear foot first, so the lead
 * foot stays a support), the root sinks until both knees soften and turns to
 * the stance heading, and the gloves come up to the guard, then the stance
 * holds with a light bounce through the knees.
 *
 * The stance itself is `StrikingStance`: measured on the body, so any stature
 * takes its own. A foot already within 1 cm of its place stays planted. The
 * line faces the `facing` target when one is given (read at the start),
 * otherwise it keeps the entry's line: a performer already in a stance keeps
 * its line, and one standing square faces straight ahead.
 *
 * The bounce: kickboxers keep a rhythmic bounce between exchanges; its height
 * is a third of the stance's sink and its rate two bounces a second,
 * provisional readings of coaching footage (the kickboxing research's rhythm
 * share) with no located measurement.
 */
export namespace IAutoMovieMotionHumanGuard {
  /**
   * The sporting guard shape. Boxing carries the gloves close to the jaw.
   * Kickboxing uses the original open glove carriage.
   */
  export type Style = "boxing" | "kickboxing";

  /**
   * Both gloves held at the fighting guard over a window
   * (`AutoMovieMotionHumanGuard.hold`), riding the trunk and head as they
   * move.
   *
   * @template Instant The instants the phases name.
   */
  export interface IHold<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the gloves start to take the guard. */
    start: Instant;

    /** The instant the gloves arrive at the guard, or `start` when absent. */
    ready?: Instant;

    /** The instant they leave it. */
    end: Instant;

    /**
     * Which hand leads; the hand on the side of the foot that stands farther
     * along the entry's heading when absent.
     */
    lead?: "left" | "right";

    /** The glove carriage; the open guard (`kickboxing`) when absent. */
    style?: Style;

    /**
     * Only these arms hold the guard (the other striking or holding); both
     * when absent.
     */
    sides?: readonly ("left" | "right")[];
  }

  /**
   * The fighting stance taken and held (`AutoMovieMotionHumanGuard.take`):
   * the feet stepped to the stance's places, the root sunk and turned, the
   * chin tucked, then a light bounce.
   *
   * @template Instant The instants the phases name.
   */
  export interface ITake<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The instant the stance starts to form. */
    start: Instant;

    /** The instant the stance is set. */
    end: Instant;

    /**
     * The instant the stance is held until, bouncing from `to`; the act's
     * end when absent.
     */
    holdEnd?: Instant;

    /** Which side leads; the entry's lead when absent. */
    lead?: "left" | "right";

    /**
     * What the stance's line faces, read at `from`; the entry's own line when
     * absent (a staggered entry's line from the rear foot to the lead, a
     * square one's heading).
     */
    facing?: IAutoMovieMotionFrameTarget;

    /** Whether the held stance bounces through the knees; `true` when absent. */
    bounce?: boolean;
  }

  /**
   * The fighting stance a performer stands in at the entry
   * (`AutoMovieMotionHumanGuard.stance`), read from where its feet stand.
   */
  export interface IStance {
    /**
     * The leading side: the foot that stands farther along the heading. Feet
     * level along it lead with the foot opposite the dominant hand (orthodox
     * for a right-hander, southpaw for a left-hander;
     * `IAutoMovieMotionHumanDominance`), and with the left foot when the
     * performer has no dominance.
     */
    lead: "left" | "right";

    /** The other side. */
    rear: "left" | "right";

    /**
     * The stance's line, the horizontal unit vector from the rear ankle to
     * the lead's, world; the heading's forward when the feet stand level.
     */
    line: IAutoMovieVector3;

    /** The stance's length, metres: the ankles' horizontal distance. */
    length: number;
  }

  /** A hand strike's timing (`AutoMovieMotionHumanGuard.delivery`). */
  export interface IDelivery {
    /** The family whose strike before this one sets the interval. */
    family: AutoMovieMotionHumanActionKey;

    /** The event of that strike's contact. */
    contact: string;

    /** The striking hand. */
    side: AutoMovieHumanSide;

    /** The point struck. */
    target: IAutoMovieMotionFrameTarget;

    /** Whether the strike before this one used the same hand. */
    same: boolean;

    /** A lone rear hand's delivery, seconds. */
    lone: IAutoMovieMotionHumanVariation.IRange;

    /** The seconds between two strikes' contacts. */
    intervals: IIntervals;

    /** The shortest delivery a combination leaves, seconds. */
    least: number;
  }

  /** The seconds between two strikes' contacts, by the hands that throw them. */
  export interface IIntervals {
    /** The same hand twice. */
    same: IAutoMovieMotionHumanVariation.IRange;

    /** The two hands in turn. */
    alternating: IAutoMovieMotionHumanVariation.IRange;
  }

  /** A step into reach (`AutoMovieMotionHumanGuard.advance`). */
  export interface IAdvance {
    /** The striking limb's side. */
    side: AutoMovieHumanSide;

    /**
     * Its surface that must reach: a hand or elbow (the arm), or a foot, knee
     * or shin (the leg).
     */
    effector: IAutoMovieMotionHumanEffector;

    /** The point struck. */
    target: IAutoMovieMotionFrameTarget;

    /**
     * The flexion a hand or a foot lands with at the limb's middle joint (the
     * elbow, or the knee), degrees: a bent limb reaches only its segments'
     * chord, so the stance steps in by what it lacks bent. Straight (0) when
     * absent. An elbow, forearm, knee or shin effector lands folded as the
     * strike folds it, so it reads none.
     */
    flexion?: number;
  }

  /**
   * The virtual opponent a strike at no target aims at
   * (`AutoMovieMotionHumanGuard.opponent`).
   */
  export interface IOpponent {
    /**
     * Its line and range (`IAutoMovieMotionTargetShadow`); the `middle` line
     * and the technique's own range when absent.
     */
    at?: IAutoMovieMotionTargetShadow;

    /** The striking limb; `arm` when absent. */
    limb?: "arm" | "leg";
  }

  /** Parameters. */
  export interface IParams {
    /**
     * How long the guard is held, seconds; 1 when absent and never under the
     * 0.6 s the stance takes to set (`guard.SET`).
     */
    duration?: number;

    /** Which side leads; the entry's leading side when absent. */
    stance?: "orthodox" | "southpaw";

    /**
     * Sport's glove carriage: `boxing` close to the jaw, `kickboxing` the more
     * open guard, both described on the stance
     * ({@link IAutoMovieMotionHumanStrikingStance}). The open guard when
     * absent.
     */
    style?: Style;

    /** What to face; the entry's line when absent. */
    facing?: IAutoMovieMotionTarget;

    /**
     * How it is performed (`IAutoMovieMotionManner`): its effort, intensity,
     * pace and variation; neutral when absent.
     */
    manner?: IAutoMovieMotionManner;
  }
}
