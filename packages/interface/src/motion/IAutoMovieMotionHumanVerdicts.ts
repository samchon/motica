import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionHumanPerformance } from "./IAutoMovieMotionHumanPerformance";
import type { IAutoMovieMotionHumanPerformer } from "./IAutoMovieMotionHumanPerformer";
import type { IAutoMovieMotionHumanSegment } from "./IAutoMovieMotionHumanSegment";

/**
 * The verdict report of a performance: every physical bound that holds for any
 * human motion whatever it means to do, read on the film a composition gives,
 * with each finding placed on the performer and the action it happens in.
 *
 * A composition that plans is not yet a composition that performs well: a hand
 * may pass through a hip, a foot may skate. A production checks its own scene
 * with this report before it looks at a single frame, and a scene is accepted
 * only when the report is clean, a cited signature value holds
 * (`AutoMovieMotionHumanSignature`) and the stills show no flaw.
 *
 * ```ts
 * const report = AutoMovieMotionHumanVerdicts.read(performance);
 * if (!report.clean)
 *   throw new Error(AutoMovieMotionHumanVerdicts.describe(report));
 * ```
 *
 * The bounds, the ones the vocabulary's own sweep holds every action to:
 *
 * - `timing`: every declared contact window and event is well formed.
 * - `tangle`: no part of a body passes more than 10 mm into another part of it
 *   (the skin's give where a hand rests on the body).
 * - `floor`, `slip`, `lift`: nothing sinks under the floor, and a planted foot
 *   neither slides nor leaves it, each within 5 mm.
 * - `jump`, `reversal`, `speed`: every joint centre travels a continuous path
 *   with no out-and-back spike and no impossible speed.
 * - `balance`: while both feet alone bear the body, its extrapolated centre of
 *   mass stays over them.
 * - `skate`, `loose`, `afloat`: a foot the motion shows on the floor does not
 *   skate, and a declared plant is neither loose nor afloat.
 * - `statics`: while a held body's bearing contacts all declare their load, the
 *   load-weighted contact centre lies under the centre of mass within 2 % of
 *   stature.
 * - `range`: every joint stays within its range of motion, within
 *   `AutoMovieEngineRomTolerance` (0.01 degrees).
 * - `unloaded`: a foot no plant on the ground holds dorsiflexes no further than
 *   an ankle bearing no weight does
 *   (`AutoMovieEngineAnkleDorsiflexion.unloaded`), within
 *   `AutoMovieEngineRomTolerance`.
 * - `turn`: no bone snaps by more than 5 degrees, the turn left once an interval
 *   is halved until a smooth turn is gone.
 * - `partner`: two people do not pass more than 10 mm into each other.
 *
 * A performer who swims or climbs a ladder is not carried by the floor, so the
 * floor, plant and balance bounds are left unread for that performer.
 *
 * Each reading is in its bound's own unit, the one its audit owner states:
 *
 * - Metres: `tangle`, `floor`, `slip`, `lift`, `jump`, `reversal`, `balance`,
 *   `afloat`, `statics` and `partner`;
 * - Metres per second: `speed`, `skate` and `loose`;
 * - Degrees: `range`, `unloaded` and `turn`;
 * - None: `timing`, whose finding reads zero.
 */
export namespace IAutoMovieMotionHumanVerdicts {
  /** The displayed motion a rhythm audit samples. */
  export type IActingRhythmView = Pick<IPerformance, "end" | "performers" | "bones" | "segments"> &
    Pick<IAutoMovieMotionHumanPerformance.IView, "prepareRhythmBearing">;

  /** A beat intentionally held or an explicitly authored attention window. */
  export interface IActingSpan {
    /** The performer being judged. */
    subject: string;
    /** Film seconds at which the span opens. */
    start: number;
    /** Film seconds at which the span closes. */
    end: number;
  }

  /** The live point an interaction asks a performer to attend to. */
  export interface IActingFocus extends IActingSpan {
    /** Read the intended target's world position at film seconds. */
    point(t: number): IAutoMovieVector3;
  }

  /** Authored beats and interaction targets the rhythm check should respect. */
  export interface IActingRhythmOptions {
    /** Intentionally stationary beats excluded from stop and hold warnings. */
    holds?: readonly IActingSpan[];
    /** Explicit attention requests, with at most one active per subject. */
    focus?: readonly IActingFocus[];
    /** Grid samples per second, 24 when absent. */
    rate?: number;
  }

  /** Film span and cast the rhythm audit sampled. */
  export interface IActingRhythmReport {
    /** Sampled performers, in performance order. */
    subjects: readonly string[];
    /** Last sampled film second. */
    end: number;
  }

  /** A bound that does not hold. */
  export interface IFinding {
    /** The bound. */
    check: string;

    /** The performer, or `a+b` for a bound between two. */
    subject: string;

    /**
     * The action the finding's instant lies in; empty before the performer's
     * first action or for a bound read over the whole film.
     */
    act: string;

    /**
     * Which occurrence of that action in the performer's chain, from 1; 0 when
     * `act` is empty.
     * @minimum 0
     * @multipleOf 1
     */
    instance: number;

    /** The reading in the bound's own unit (units above); for `timing`, 0. */
    value: number;

    /** The limit it exceeds, in the same unit; for `timing`, 0. */
    limit: number;

    /** The film second of the reading. */
    time: number;

    /** What the reading is of: a bone, a pair of parts, or the fault's text. */
    where: string;
  }

  /**
   * Read every bound on a performance, or on one span of its film. The report
   * of a performance.
   */
  export interface IReport {
    /** Whether every bound holds. */
    clean: boolean;

    /** Findings from bounds that could not be certified during sampling. */
    errors?: readonly IAutoMovieConstraintError[];

    /**
     * The bounds that do not hold, performer by performer in the order they
     * were given.
     */
    findings: IAutoMovieMotionHumanVerdicts.IFinding[];

    /**
     * The flights still in the air at the film's end, each as
     * `prop@launch-second`: allowed, since a shot into the distance is
     * legitimate, and so reported apart from the findings. `of` always fills
     * it; absent from a report built by hand.
     */
    unended?: string[];
  }

  /**
   * Read every bound on a performance, or on one span of its film. Input span
   * of AutoMovieMotionHumanVerdicts. The film seconds the bounds are read over;
   * the whole film when absent.
   */
  export interface IOfSpan {
    /** Beginning of the judged interval, in performance seconds. */
    start: number;
    /** End of the judged interval, in performance seconds. */
    end: number;
  }

  /**
   * One performer of a verdict report as a film names it: the subject the
   * report's findings carry, the film's entity path of that performer and
   * whether the floor carries the body.
   */
  export interface IPerformer {
    /** The performer's subject, as the report names it. */
    subject: string;

    /** The film's canonical entity path of the performer. */
    path: string;

    /**
     * Whether the performer swims or climbs a ladder, so the floor, plant and
     * balance bounds were left unread for them.
     */
    airborne: boolean;
  }

  /**
   * What the verdicts read of a performance: its length, its performers'
   * bodies, their displayed poses and bones, the props' frames and flights, the
   * solved windows and each performer's placed actions.
   */
  export interface IPerformance extends Pick<
    IAutoMovieMotionHumanPerformance.IView,
    "end" | "pose" | "bones" | "prop" | "site" | "flights" | "simulations"
  > {
    /** The performers, by subject, with their bodies. */
    readonly performers: readonly Pick<
      IAutoMovieMotionHumanPerformer,
      "subject" | "body"
    >[];

    /**
     * A performer's placed actions, in film order.
     *
     * @param subject The performer.
     * @returns The actions.
     */
    segments(subject: string): readonly ISegment[];
  }

  /**
   * What the verdicts read of a placed action: its identity, its film span, its
   * params (for the water it names) and its prepared motion.
   */
  export interface ISegment extends Pick<
    IAutoMovieMotionHumanSegment,
    "id" | "index" | "name" | "offset" | "entryTime" | "end" | "params" | "motion"
  > {}

  /**
   * A performance a film offers to be read, with the entity path of each of its
   * performers.
   */
  export interface ISource {
    /** The film's human performance. */
    performance: IAutoMovieMotionHumanPerformance.IView & {
      /** Refused authoring requirements collected during preparation. */
      readonly errors?: readonly IAutoMovieMotionError[];
      /** Plausibility findings collected during preparation. */
      readonly warnings?: readonly IAutoMovieMotionError[];
    };

    /** The film's canonical entity path of each performer, by subject. */
    paths: Readonly<Record<string, string>>;

    /**
     * The performance second the film's first frame shows, as when a film
     * opens on a performance after a lead-in; 0 when absent. Nothing before it
     * is judged, and verdict times read on the film's clock.
     */
    start?: number;

    /**
     * The last performance second the film shows; the performance's end when
     * absent. Nothing after it is judged.
     */
    end?: number;

    /** Authored hold and focus spans on the performance clock. */
    rhythm?: IActingRhythmOptions;
  }
}
