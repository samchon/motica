import type { IAutoMovieMotionHumanActionContext } from "./IAutoMovieMotionHumanActionContext";
import type { IAutoMovieMotionHumanDefault } from "./IAutoMovieMotionHumanDefault";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanSkill } from "./IAutoMovieMotionHumanSkill";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieProficiency } from "./IAutoMovieProficiency";

/**
 * How skill, style and chance shape a performer's movements: a law's declared
 * ranges, the records of the readers that apply them, and the seeded offset of a
 * symbolic slot.
 *
 * A law declares its skill-dependent quantities as cited ranges and its discipline's
 * measured differences; the variation reads them through the records quantity,
 * submovements, coordination, accuracy, anticipation and reaction, and each read
 * reports a use.
 *
 * The seeded offset of a symbolic slot is how one performance of an action differs
 * from the next.
 *
 * A slot is one authored value of a law: a place, a strike point, a direction, an
 * amount, a duration, a pause, an elbow place, an elbow bend or a path's curvature. A
 * symbolic owner resolves the slot to one value; a law passes that value through the
 * function of its slot type here with a slot key, and a primitive reads the result.
 * The result has the type of the input.
 *
 * The offset's spread at `variation` 1 is a row of `SPREADS`, read between its novice
 * and its elite value on the performer's `path` axis for a spatial slot and on the
 * `timing` axis for a temporal one; `variation` scales it linearly. Every component is
 * a normal truncated at `TRUNCATE` spreads. An offset is bounded without clamping: the
 * spread is multiplied by one factor of at most 1, the largest for which the offset at
 * `TRUNCATE` stays inside the slot's bound, so no value piles up at a bound.
 *
 * A named value keeps its name. On an axis of names, the bound is `MARGIN` of the
 * distance from the value to the nearer edge of its name's cell, an edge being the
 * midpoint with the neighbouring name, so the varied value is still nearer to its own
 * name than to any other.
 *
 * The truncation, the margin and the draws are those of the draw helper. A place's
 * offset is the place helper's; an amount's, an elbow's and a curvature's are the form
 * helper's.
 *
 * A slot's draws come from its own stream, keyed by the chain seed, the performer, the
 * action's id and the slot key, so adding or removing a slot moves no other slot. The
 * repeat of the action is the index into the slot's low-discrepancy sequence, so
 * consecutive repeats land apart. Without variation every function returns its input
 * and reads no draw.
 */
export namespace IAutoMovieMotionHumanVariation {
  /**
   * A measured quantity's cited range across skill: what a law declares, and all it
   * declares, of how skill changes a quantity. The common layer reads it.
   */
  export interface IRange {
    /**
     * The quantity's key, such as `reach.place`. The trial draw also uses the take
     * seed, the performer, the action and its instance. The character draw uses their
     * style seed when given, or the take seed and performer.
     */
    key: string;

    /** The novice's value, in `unit`. */
    novice: number;

    /** The elite's value, in `unit`. */
    elite: number;

    /** The unit of both values. */
    unit: IAutoMovieMotionHumanDefault.Unit;

    /** Where the two values come from. */
    source: IAutoMovieMotionHumanDefault.ISource;

    /**
     * The skill axis the quantity follows; `path` for a spatial quantity when absent (a
     * temporal one states `timing`).
     */
    axis?: IAutoMovieProficiency.Axis;

    /**
     * The trial-to-trial coefficient of variation for a novice and for an elite, such
     * as Bril et al. 2010's 12 % and 3 % for a striking amplitude; no scatter when
     * absent.
     */
    scatter?: readonly [novice: number, elite: number];

    /**
     * The share of the scatter's variance that belongs to the character, in [0, 1]. Use
     * 1 for a trait held across repeats or 0 for trial-to-trial scatter only. Defaults to
     * 0.5. Give the performer a style seed to hold the character share across independent
     * takes.
     *
     * @minimum 0
     * @maximum 1
     */
    style?: number;
  }

  /**
   * A categorical quantity a law declares: its options and how often each occurs (a
   * listener's nod of one cycle in 51 % of nods, two in 33 %), drawn once per instance.
   */
  export interface IChoice {
    /** The quantity's key; the draw is keyed by it as a range's is. */
    key: string;

    /**
     * The options and their weights; at least one, every weight positive.
     *
     * @minItems 1
     */
    options: readonly IOption[];

    /** Where the weights come from. */
    source: IAutoMovieMotionHumanDefault.ISource;
  }

  /** One option of a categorical quantity. */
  export interface IOption {
    /** The option's value (a count, an index), in the quantity's unit. */
    value: number;

    /**
     * Its weight, relative to the others; positive.
     *
     * @exclusiveMinimum 0
     */
    weight: number;
  }

  /**
   * A quantity an author bounds and the seed draws evenly between, once per
   * instance: a puff on a cigarette lasting 1.6 to 2.1 s.
   */
  export interface IBetween {
    /** The quantity's key; the draw is keyed by it as a range's is. */
    key: string;

    /** The least value, in the quantity's own unit. */
    minimum: number;

    /** The greatest value, in the same unit; at least `minimum`. */
    maximum: number;

    /** Where the bounds come from. */
    source: IAutoMovieMotionHumanDefault.ISource;
  }

  /**
   * A discipline's skill differences: its cited ranges, and its own ranges for the
   * mechanisms the common layer models, where its studies measured them.
   */
  export interface IDiscipline {
    /** The discipline's name (`darts`, `boxing`, `knapping`). */
    name: string;

    /** The discipline's measured quantities. */
    ranges: readonly IRange[];

    /**
     * The discipline's own ranges for the common mechanisms, each replacing the generic
     * one with its own citation; the generic ones when absent.
     */
    mechanisms?: IMechanisms;

    /**
     * The discipline's faults: movements that appear as skill falls (a novice boxer's
     * guard dropping after a punch, a novice swimmer lifting the head to breathe); none
     * when absent.
     */
    faults?: readonly IFault[];
  }

  /**
   * A fault a discipline declares: how strongly it appears at each skill and in how
   * many instances. The law composes the fault's shape from owner commands and passes
   * it through the fault function, which weighs it.
   */
  export interface IFault {
    /** The fault's key, such as `guard.drop`; its draws are keyed by it. */
    key: string;

    /**
     * Its weight, a share in [0, 1] (unit empty), for a novice and an elite on its
     * axis: `{ novice: 1, elite: 0 }` for a fault an elite never shows.
     */
    weight: IRange;

    /**
     * The share of instances in which it appears, in [0, 1], for a novice and an elite,
     * drawn once per instance; every instance when absent.
     */
    chance?: IRange;
  }

  /** A fault's shape to weigh. */
  export interface IFaultProps {
    /** The fault's key, one the discipline declares. */
    key: string;

    /**
     * The fault's shape: a part of tracks only, built by owner commands, whose weights
     * the fault's weight scales.
     */
    part: IAutoMovieMotionHumanPreparedPart;

    /** The discipline; the context's when absent. */
    discipline?: IDiscipline;

    /** The skill; the performer's when absent. */
    skill?: IAutoMovieMotionHumanSkill;
  }

  /**
   * A discipline's own ranges for the common layer's skill mechanisms; each absent one
   * keeps the generic range.
   */
  export interface IMechanisms {
    /**
     * The impulse variability constant of an aimed movement's endpoint scatter, seconds
     * (`k` of Schmidt et al. 1979's `k D / T`).
     */
    submovements?: IRange;

    /**
     * The share of a distal joint's excursion a performer freezes (Vereijken et al.
     * 1992).
     */
    freezing?: IRange;

    /**
     * The proximal-to-distal onset lag between consecutive segments, as a share of the
     * movement (Putnam 1993).
     */
    lag?: IRange;

    /** The quiet eye's duration before a movement, seconds (Vickers 1996). */
    quietEye?: IRange;

    /**
     * How long before a movement the posture prepares for it, seconds (anticipatory
     * postural adjustments, Aruin and Latash 1995).
     */
    anticipation?: IRange;

    /**
     * The intercept of an aimed movement's time, seconds (`a` of Fitts's law,
     * `a + b log2(D / W + 1)`).
     */
    intercept?: IRange;

    /** The slope of an aimed movement's time, seconds per bit of difficulty (`b` of Fitts's law). */
    slope?: IRange;

    /**
     * The primary submovement's undershoot, as a share of the distance (Elliott, Helsen
     * and Chua 2001).
     */
    undershoot?: IRange;

    /**
     * How rigidly a chain's segments are coupled, in [0, 1] (the cross-correlation of
     * their angles, Vereijken et al. 1992).
     */
    coupling?: IRange;

    /**
     * A simple reaction time for each sense a stimulus is perceived by, seconds: from a
     * stimulus the performer waits for to the onset of its answer. Each absent band keeps
     * the generic one.
     */
    reaction?: IReactions;
  }

  /**
   * The complete set of generic skill ranges for the common mechanisms.
   *
   * It supplies the fallback for each range omitted by a discipline, including
   * each omitted reaction band. Each range carries its unit and source.
   */
  export interface IMechanismRanges
    extends Required<Omit<IMechanisms, "reaction">> {
    /** Simple reaction-time ranges in seconds for sight, hearing and touch. */
    reaction: Readonly<Required<IReactions>>;
  }

  /**
   * A simple reaction's band for each sense a stimulus is perceived by. In each band,
   * `scatter` is the occurrence's coefficient of variation and `style` the share of that
   * variance that differs between people rather than between one person's trials.
   */
  export interface IReactions {
    /** A stimulus seen: a light, a partner's move. */
    seen?: IRange;

    /** A stimulus heard: a word of command, a shot, a drum. */
    heard?: IRange;

    /** A stimulus felt on the skin: a tap, a push felt through the hands. */
    touch?: IRange;
  }

  /**
   * A measured quantity for a performer: its declared range read at the performer's
   * skill, the performer's style and the instance's scatter.
   */
  export interface IQuantity {
    /** The quantity's declared range. */
    range: IRange;

    /** The skill the range is read at; the performer's when absent. */
    skill?: IAutoMovieMotionHumanSkill;

    /**
     * Which repeat of the quantity within the occurrence, a whole number from 0: the
     * cycle of a repeated stroke. Each repeat takes its own instance draw, while the
     * performer's style draw stays the same in every repeat; 0 when absent.
     *
     * @minimum 0
     * @multipleOf 1
     */
    repeat?: number;
  }

  /** A quantity as read, with its report entry. */
  export interface IQuantified {
    /** The value, in the range's unit. */
    value: number;

    /** The report entry the reading command adds to its part's `variations`. */
    use: IUse;
  }

  /**
   * One read of a declared or generic range, as a plan reports it: which quantity, the
   * value used and its basis.
   */
  export interface IUse {
    /** The quantity's key. */
    key: string;

    /** The value used, in the range's unit. */
    value: number;

    /** The basis of the range the value was read from. */
    source: IAutoMovieMotionHumanDefault.ISource;
  }

  /**
   * A seeded offset to draw around a nominal value: an aimed hand's endpoint error, a
   * released prop's scatter, a landing's spread.
   */
  export interface IOffset {
    /** The offset's key; its draw is keyed by it per instance. */
    key: string;

    /**
     * The standard deviation of each component, in the caller's unit (metres for a
     * place, as the accuracy's scatter gives it).
     */
    deviation: number;

    /**
     * The largest size the offset may reach, in the same unit: the room the nominal
     * value leaves before the result stops being valid (a target's half width, a slot's
     * margin).
     */
    bound: number;

    /** How many components the offset has: 1 for a scalar, 2 or 3 for a point. */
    dimensions: 1 | 2 | 3;
  }

  /** A drawn offset with its report entry. */
  export interface IOffsetted {
    /** The offset's components, in the deviation's unit, its size within the bound. */
    offset: readonly number[];

    /** The report entry the drawing command adds to its part's `variations`. */
    use: IUse;
  }
  /** An aimed movement to analyse into submovements. */
  export interface ISubmovements {
    /** The movement's key; its draws are keyed by it. */
    key: string;

    /** The distance to the goal, metres. */
    distance: number;

    /**
     * The goal's width along the movement, metres; 0 for a point. A submovement that
     * lands within half of it needs no correction.
     */
    target: number;

    /**
     * The movement's planned duration, seconds; positive.
     *
     * @exclusiveMinimum 0
     */
    duration: number;

    /** The discipline; the context's when absent. */
    discipline?: IDiscipline;

    /** The skill; the performer's when absent. */
    skill?: IAutoMovieMotionHumanSkill;
  }

  /** An aimed movement as a primary submovement and the corrections that bring it onto its goal (Meyer et al. 1988). */
  export interface IMovement {
    /** The submovements in order, the last ending on the goal. */
    strokes: readonly IStroke[];

    /**
     * The movement's progress toward its goal at a share of its duration: the
     * sum of its submovements, each minimum-jerk over its own window.
     *
     * @param u The share of the movement's duration, in [0, 1].
     * @returns The share of the distance covered: 0 at the start, 1 at the
     *   end, beyond 1 inside an overshoot.
     */
    ratio(u: number): number;

    /** The ranges read, as report entries. */
    uses: readonly IUse[];
  }

  /** One submovement of an aimed movement. */
  export interface IStroke {
    /** Its opening, as a share of the movement's duration. */
    start: number;

    /** Its close, as a share of the movement's duration. */
    end: number;

    /**
     * The distance it covers, as a share of the movement's distance; negative for a
     * correction back from an overshoot.
     */
    amplitude: number;
  }

  /** A multi-segment movement to coordinate, proximal to distal. */
  export interface ICoordination {
    /**
     * How many segments move, from the proximal one; at least 1.
     *
     * @minimum 1
     * @multipleOf 1
     */
    segments: number;

    /**
     * The movement's duration, seconds; positive.
     *
     * @exclusiveMinimum 0
     */
    duration: number;

    /** The discipline; the context's when absent. */
    discipline?: IDiscipline;

    /** The skill; the performer's when absent. */
    skill?: IAutoMovieMotionHumanSkill;
  }

  /**
   * How a performer recruits a chain of segments: how much of each segment's excursion
   * it releases, when each starts after the one before it, and how rigidly they are
   * coupled.
   */
  export interface ICoordinated {
    /**
     * Each segment's share of its full excursion, proximal first: 1 where released, less
     * toward the distal end where frozen.
     */
    gains: readonly number[];

    /**
     * Each segment's onset after the movement's, seconds, proximal first: 0 for all when
     * moved as one block, rising toward the distal end in a kinetic chain.
     */
    delays: readonly number[];

    /**
     * How rigidly the segments are coupled, in [0, 1]: near 1 when they move as one,
     * lower when released.
     *
     * @minimum 0
     * @maximum 1
     */
    coupling: number;

    /** The ranges read, as report entries. */
    uses: readonly IUse[];
  }

  /** An aimed movement whose time and scatter are read. */
  export interface IAccuracy {
    /** The distance to the goal, metres. */
    distance: number;

    /**
     * The target's width across the grip or the touch, metres; 0 for a point.
     */
    target: number;

    /** The discipline; the context's when absent. */
    discipline?: IDiscipline;

    /** The skill; the performer's when absent. */
    skill?: IAutoMovieMotionHumanSkill;
  }

  /** An aimed movement's time and endpoint scatter at a skill. */
  export interface IAccurate {
    /** The movement's time, seconds. */
    duration: number;

    /** The endpoint's standard deviation along the movement, metres. */
    scatter: number;

    /** The ranges read, as report entries. */
    uses: readonly IUse[];
  }

  /** What an anticipation is read for. */
  export interface IAnticipation {
    /** The discipline; the context's when absent. */
    discipline?: IDiscipline;

    /** The skill; the performer's when absent. */
    skill?: IAutoMovieMotionHumanSkill;
  }

  /** How early a performer prepares a movement. */
  export interface IAnticipated {
    /** How long before the movement the posture starts to prepare, seconds. */
    posture: number;

    /** How long the gaze rests on the target before the movement, seconds. */
    gaze: number;

    /** The ranges read, as report entries. */
    uses: readonly IUse[];
  }

  /** What a reaction time is read for. */
  export interface IReaction {
    /**
     * The sense the stimulus is perceived by, which selects its band in the mechanisms'
     * reaction bands; `seen` when absent.
     */
    sense?: keyof IReactions;

    /**
     * The name of what the performer waits for: the partner's instant, cue or goal the
     * reaction answers. It keys the instance draw, so two owners waiting on different
     * stimuli in one act draw apart; the band's own key when absent. The performer's
     * style draw stays keyed by the band.
     */
    stimulus?: string;

    /**
     * Which reaction to the same stimulus within the occurrence, a whole number from 0:
     * the second of two commands a law waits on. Each takes its own instance draw, while
     * the performer's style draw stays the same in every one; 0 when absent.
     *
     * @minimum 0
     * @multipleOf 1
     */
    repeat?: number;

    /** The discipline; the context's when absent. */
    discipline?: IDiscipline;

    /** The skill; the performer's when absent. */
    skill?: IAutoMovieMotionHumanSkill;
  }

  /** A reaction time drawn for a performer and occurrence. */
  export interface IReacted {
    /**
     * The time from the stimulus to the answer's onset, seconds; positive, the same for
     * the same seed. A response faster than about 0.1 s is an anticipation of the
     * stimulus, not a reaction to it.
     *
     * @exclusiveMinimum 0
     */
    delay: number;

    /** The ranges read, as report entries. */
    uses: readonly IUse[];
  }

  /** What the slots of one action instance draw from. */
  export interface ISource {
    /**
     * The skill the spreads are read on; a stated proficiency replaces its `path` and
     * `timing` axes.
     */
    skill: IAutoMovieMotionHumanSkill;

    /**
     * The factor on every spread, in (0, 1].
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    variation: number;

    /**
     * The draws of one slot.
     *
     * @param key The slot key, a short stable string such as `reach.place`.
     * @returns The slot's stream and the repeat's index in it.
     */
    series(key: string): IAutoMovieMotionHumanActionContext.ISeries;
  }

  /** A point of a region's tangent plane, from the region's own point. */
  export interface ITangent {
    /** Along the region's bone toward the head, metres. */
    up: number;

    /** Toward the body's left, metres. */
    out: number;
  }

  /** What a strike point's spread is read from. */
  export interface IStrike {
    /**
     * The region's radius, metres: every point within it is nearer to this region than
     * to any other.
     */
    radius: number;

    /** The end point scatter of the striking hand or foot, metres. */
    scatter: number;

    /**
     * The weapon's travel projected on the tangent plane; absent or zero, the travel
     * runs along the normal.
     */
    along?: IAutoMovieMotionHumanVariation.ITangent;
  }

  /**
   * One seeded strike offset within a region (`AutoMovieMotionHumanVariation.strike`):
   * the region and the end point scatter, the key its draw is read on, and the
   * manner whose `variation` spreads it and whose `consistency` replaces the
   * performer's path skill for it.
   */
  export interface IStrikeDraw extends IStrike {
    /** The draw's key; one key per repeat gives each repeat its own offset. */
    key: string;

    /** The strike's manner; no spread when absent or its `variation` is 0. */
    manner?: Pick<IAutoMovieMotionManner, "variation" | "consistency">;
  }

  /** The spread of one quantity over seeds. */
  export interface IReport {
    /** How many seeds were read. */
    count: number;

    /** The mean. */
    mean: number;

    /** The standard deviation (population). */
    deviation: number;

    /** The least value and its seed. */
    minimum: IReportMinimum;

    /** The greatest value and its seed. */
    maximum: IReportMaximum;

    /** The deviation over the mean's magnitude; 0 when the mean is 0. */
    coefficient: number;

    /** How many distinct values were read, to a part in a million of the range. */
    distinct: number;
  }

  /** The maximum object of {@link IReport}. */
  export interface IReportMaximum {
    /**
     * Value drawn for the named variation variable, in that variable's documented unit.
     */
    value: number;
    /**
     * Deterministic draw seed retained so this reported value can be reproduced.
     */
    seed: string;
  }

  /** The minimum object of {@link IReport}. */
  export interface IReportMinimum {
    /**
     * Value drawn for the named variation variable, in that variable's documented unit.
     */
    value: number;
    /**
     * Deterministic draw seed retained so this reported value can be reproduced.
     */
    seed: string;
  }

  /** Body measures as shares of stature, dimensionless. */
  export interface IProportions {
    /** The head's height, chin to crown. */
    head: number;

    /** The shoulders' width. */
    shoulders: number;

    /** The arm, shoulder to fingertip. */
    arm: number;

    /** The trunk, hips to shoulders. */
    trunk: number;

    /** The leg, hip to sole. */
    leg: number;
  }
}
