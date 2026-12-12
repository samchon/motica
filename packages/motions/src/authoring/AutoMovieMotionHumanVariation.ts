import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanVariationProfile,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_VARIATION_FREE } from "../internal/seeded-variation/HUMAN_VARIATION_FREE";
import { HUMAN_VARIATION_MECHANISMS } from "../internal/seeded-variation/HUMAN_VARIATION_MECHANISMS";
import { HUMAN_VARIATION_POINT } from "../internal/seeded-variation/HUMAN_VARIATION_POINT";
import { HUMAN_VARIATION_STROKES } from "../internal/seeded-variation/HUMAN_VARIATION_STROKES";
import { HUMAN_VARIATION_STYLE } from "../internal/seeded-variation/HUMAN_VARIATION_STYLE";
import { chooseHumanVariation } from "../internal/seeded-variation/chooseHumanVariation";
import { drawHumanVariationBetween } from "../internal/seeded-variation/drawHumanVariationBetween";
import { humanVariationStrike } from "../internal/seeded-variation/humanVariationStrike";
import { motionHumanVariation } from "../internal/seeded-variation/motionHumanVariation";
import { varyHumanAccuracy } from "../internal/seeded-variation/varyHumanAccuracy";
import { varyHumanAnticipation } from "../internal/seeded-variation/varyHumanAnticipation";
import { varyHumanCoordination } from "../internal/seeded-variation/varyHumanCoordination";
import { varyHumanFault } from "../internal/seeded-variation/varyHumanFault";
import { varyHumanOffset } from "../internal/seeded-variation/varyHumanOffset";
import { varyHumanQuantity } from "../internal/seeded-variation/varyHumanQuantity";
import { varyHumanReaction } from "../internal/seeded-variation/varyHumanReaction";
import { varyHumanSubmovements } from "../internal/seeded-variation/varyHumanSubmovements";
import { varyHumanTransport } from "../internal/seeded-variation/varyHumanTransport";
import { variationProfile } from "../internal/variation/variationProfile";

/**
 * How skill, style and chance shape a performer's movements: every measured
 * quantity a law declares, and the mechanisms the motor-control literature
 * finds change with skill.
 *
 * A law declares only cited novice-to-elite ranges
 * (`IAutoMovieMotionHumanVariation.IRange`) and, through its discipline, the
 * skill differences its own studies measured; this owner computes the rest. A
 * quantity is its range read at the performer's skill, then moved by the
 * character's style and the trial's scatter. The character draw uses their
 * style seed and the quantity. The trial draw uses the take seed, subject,
 * action, occurrence and quantity. That separation preserves an individual
 * motor signature across repeats (Słowiński et al. 2016). The mechanisms are:
 *
 * - variability that falls with skill: a declared scatter (Bril et al. 2010)
 *   and impulse variability's endpoint scatter `k D / T` (Schmidt et al.
 *   1979);
 * - corrective submovements: a primary submovement that undershoots and
 *   scatters, corrected until it lands on the goal (Meyer et al. 1988), so a
 *   novice's movement is less smooth than an elite's (Hogan and Sternad
 *   2009);
 * - freezing and release of degrees of freedom, and the proximal-to-distal
 *   sequence of a kinetic chain (Bernstein 1967; Vereijken et al. 1992;
 *   Putnam 1993);
 * - speed and accuracy: an aimed movement's time by Fitts's law with a
 *   skill-dependent intercept and slope (Fitts 1954; MacKenzie 1992), and its
 *   scatter;
 * - anticipation: postural preparation and the quiet eye before a movement
 *   (Aruin and Latash 1995; Vickers 1996);
 * - reaction: the time from a stimulus to the answer's onset, positive and
 *   skewed toward long times, differing between people and between one
 *   person's trials (Luce 1986; Woods et al. 2015).
 *
 * Use `quantity` for every number a law states that differs with skill (a
 * place's spread, an amplitude, a hold): declare its cited range and read it
 * here, never as a bare constant. Use the mechanism readers inside a command
 * that plans an aimed reach (`submovements`, `accuracy`), a kinetic chain
 * (`coordination`), a movement's preparation (`anticipation`) or a wait on
 * a stimulus (`reaction`). A phase's length needs none of these:
 * `AutoMovieMotionHumanPhases` applies the performer's timing itself. A
 * discipline's own measured differences
 * (`IAutoMovieMotionHumanVariation.IDiscipline`) reach every reader through
 * the law's `discipline`.
 *
 * Every read is closed form and deterministic: the same seed gives the same
 * value, different seeds stay within the truncated scatter, and no refusal
 * depends on the seed. Each returns the report entries of the ranges it read,
 * which the reading command adds to its part's `variations`.
 *
 * The example reads a hammer stroke's amplitude: an illustrative 0.30 m for a
 * novice and 0.22 m for an elite, marked provisional until measured, with
 * Bril et al. 2010's 12 % and 3 % trial-to-trial scatter. The command that
 * strokes by `amplitude.value` lists `amplitude.use` in its part's
 * `variations`.
 *
 * @example
 *   const amplitude = AutoMovieMotionHumanVariation.quantity(context, {
 *     range: {
 *       key: "strike.amplitude",
 *       novice: 0.3,
 *       elite: 0.22,
 *       unit: "m",
 *       source: {
 *         type: "provisional",
 *         missing: "a measured novice and elite hammer stroke amplitude",
 *       },
 *       scatter: [0.12, 0.03],
 *     },
 *   });
 */
export namespace AutoMovieMotionHumanVariation {
  /**
   * Generic skill ranges used when a discipline omits a mechanism or reaction band.
   *
   * Each entry records its unit, skill axis and source. The reaction ranges
   * give simple reaction times in seconds for sight, hearing and touch.
   */
  export const MECHANISMS: Readonly<IAutoMovieMotionHumanVariation.IMechanismRanges> = HUMAN_VARIATION_MECHANISMS;

  /**
   * The smallest goal width an aimed movement's time reads, metres: a point
   * goal is reached within this tolerance, so Fitts's index stays finite.
   */
  export const POINT: number = HUMAN_VARIATION_POINT;

  /**
   * The endpoint tolerance of a movement in free space, metres: a movement
   * with no goal to stop on ends anywhere within it, so its time follows
   * Fitts's law at this width.
   */
  export const FREE: number = HUMAN_VARIATION_FREE;
  /**
   * The share of a quantity's scatter variance that is the performer's own
   * style, the same in every repeat; the rest is each instance's.
   */
  export const STYLE: number = HUMAN_VARIATION_STYLE;

  /**
   * The most submovements an aimed movement takes: the primary and its
   * corrections.
   */
  export const STROKES: number = HUMAN_VARIATION_STROKES;

  /**
   * A measured quantity for this performer and occurrence: its range read at
   * the performer's skill on the range's axis (`path` when absent), moved
   * by the performer's style and the instance's scatter.
   *
   * Use it for every number a law states that differs with skill; a constant
   * that does not differ with skill belongs in `AutoMovieMotionHumanDefaults`
   * instead, and a categorical count in {@link choice}.
   *
   * The scatter is the range's coefficient of variation at that skill; a share
   * of its variance (the range's `style`, `STYLE` when absent) is the
   * character's draw, keyed by the character's style seed and the quantity. The
   * take seed and subject id identify that character draw when no style seed is
   * given. The rest is the trial's scatter, keyed by the take seed, subject,
   * action, instance, quantity and repeat (`repeat`, 0 when absent). Each draw
   * is a standard normal truncated at two spreads.
   *
   * A refusal never depends on the seed: an owner that judges a varied
   * quantity's feasibility judges its nominal value (the range read at the
   * skill, with no draw), and shrinks the spread until the two-spread
   * envelope fits the feasible bound, as {@link offset} does. No refusal.
   *
   * @param context The occurrence's context, whose skill, performer and
   *   draws apply.
   * @param props The declared range, the skill to read it at and the
   *   repeat.
   * @returns The value and its report entry.
   */
  export function quantity(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IQuantity,
  ): IAutoMovieMotionHumanVariation.IQuantified {
    return varyHumanQuantity(context, props);
  }

  /**
   * A bounded quantity for this occurrence, drawn evenly between the bounds
   * an author gives, once per instance (keyed like a range's instance draw):
   * a hold that lasts 1.6 to 2.1 s.
   *
   * Use it where a law's parameters state two bounds rather than a skill
   * range; a quantity that differs with skill is a {@link quantity}.
   *
   * @param context The occurrence's context.
   * @param props The key, the bounds and their source.
   * @returns The value and its report entry, or a `parameter` finding on `maximum` for a
   *   maximum below the minimum.
   */
  export function between(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IBetween,
  ): ReturnType<typeof drawHumanVariationBetween> {
    return drawHumanVariationBetween(context, props);
  }

  /**
   * A categorical quantity for this occurrence: one of its options, drawn
   * by weight once per instance (keyed like a range's instance draw), such
   * as how many cycles a listener's nod takes.
   *
   * @param context The occurrence's context.
   * @param props The options and their weights.
   * @returns The value and its report entry, or a `parameter` finding with no option or a
   *   weight that is not positive (axis `options`).
   */
  export function choice(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IChoice,
  ): ReturnType<typeof chooseHumanVariation> {
    return chooseHumanVariation(context, props);
  }

  /**
   * A seeded aim offset of one strike within the struck region, in the
   * region's tangent plane, metres.
   *
   * The offset is the performer's intent scatter, a share of the region's
   * radius read at its path skill (`manner.consistency` replacing it), joined
   * by the striking limb's end point scatter, and spread by
   * `manner.variation`. It is narrower across a known travel direction
   * (`along`), and shrunk by one factor of at most 1 until every draw the
   * truncation allows to a novice at `variation` 1, the widest performer,
   * lies within the radius. Every performer shrinks alike, so an elite stays
   * narrower than a novice by the spread's ratio however small the region,
   * and a refusal judged on the region's own point never depends on the
   * seed. Each key draws once per instance, so repeats differ and the same
   * seed replays. No spread, the
   * region's own point, without a manner variation or a positive radius.
   *
   * @param context The occurrence's skill and series.
   * @param props The region's radius, the scatter, the travel, the key and
   *   the manner.
   * @returns The tangent offset, or a `parameter` finding on `manner.variation` or
   *   `manner.consistency` outside 0 to 1.
   */
  export function strike(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IStrikeDraw,
  ): IAutoMovieResult<IAutoMovieMotionHumanVariation.ITangent, IAutoMovieMotionError, null> {
    const source: ReturnType<typeof motionHumanVariation> = motionHumanVariation(context, props.manner);
    return source.success
      ? { ...source, value: humanVariationStrike(source.value, props.key, props) }
      : source;
  }

  /**
   * A seeded offset around a nominal value for this occurrence: an aimed
   * hand's endpoint error, a released prop's scatter, a landing's spread.
   *
   * Use it wherever an owner varies a place or an amount by a deviation it has
   * read from an admitted {@link accuracy} result, so no owner draws randomness itself. Each
   * component is a standard normal truncated at two spreads, drawn once per
   * instance and keyed by `key`; the deviation is shrunk by one factor of at
   * most 1 until the largest offset the truncation allows fits `bound`, so no
   * value piles up at the bound and a refusal judged on the nominal value
   * never depends on the seed.
   *
   * @param context The occurrence's context, whose draws apply.
   * @param props The key, the deviation, the bound and the dimensions.
   * @returns The offset and its report entry, or a `parameter` finding on a negative deviation
   *   or bound (axis `deviation` or `bound`); give 0 or more.
   */
  export function offset(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IOffset,
  ): ReturnType<typeof varyHumanOffset> {
    return varyHumanOffset(context, props);
  }

  /**
   * A discipline's fault, weighed for this performer and occurrence: the
   * fault's shape, a part of tracks, scaled by how strongly and whether the
   * fault appears.
   *
   * Use it for every movement that marks a lack of skill in a discipline (a
   * guard that drops after a punch, a head lifted to breathe): build the
   * fault's shape from owner commands as the full fault, and pass it here; the
   * law never sees the weight. The weight is the fault's `weight` range read
   * at the skill and moved by the performer's style (the same in every
   * repeat), times 0 or 1 by the instance's draw against its `chance` range;
   * every track's weight is multiplied by it, and at 0 the part has no
   * track. The part reports `<key>.weight` and `<key>.chance` in its
   * variations. Feasibility is judged on the part at full weight, so no
   * refusal depends on the seed.
   *
   * @param context The occurrence's context, whose discipline declares the
   *   fault.
   * @param props The fault's key and shape.
   * @returns The weighed part, or a `parameter` finding on a key the discipline
   *   does not declare (axis `key`; declare the fault in the discipline's
   *   `faults`), or a part with anything but tracks and their inputs (events,
   *   contacts, claims, holds, wears, mounts, drives, launches, cues, weapons,
   *   forces, limits, a wielded tool, named modifiers, flights or an end),
   *   which cannot be weighed (axis `part`; build the fault
   *   from tracks only).
   */
  export function fault(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IFaultProps,
  ): ReturnType<typeof varyHumanFault> {
    return varyHumanFault(context, props);
  }

  /**
   * An aimed movement as a primary submovement and its corrections (Meyer et
   * al. 1988, the optimised submovement model).
   *
   * The primary submovement covers the distance less the undershoot
   * (`MECHANISMS.undershoot`). While the error left exceeds half the goal's
   * width, a correction covers it with its own undershoot; the last submovement
   * lands on the goal. Every submovement, the primary included, takes the time
   * the performer's aimed movement of its size takes ({@link accuracy}), as the
   * optimised submovement model times each one, and the submovements are laid
   * end to end and scaled into the movement's duration, each minimum-jerk over
   * its own window, so a short movement hurries its primary and its corrections
   * alike. Each is scattered by impulse variability `k D / T` over its own
   * aimed time (Schmidt et al. 1979; `MECHANISMS.submovements`). A novice, with
   * larger `k` and undershoot, makes more corrections and a less smooth
   * movement than an elite (Hogan and Sternad 2009).
   *
   * @param context The occurrence's context.
   * @param props The movement's key, distance, goal width and duration.
   * @returns The submovements and their progress, or a `parameter` finding on a negative distance
   *   or goal width (axis `distance` or `target`), or a duration that is not
   *   positive (axis `duration`).
   */
  export function submovements(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.ISubmovements,
  ): ReturnType<typeof varyHumanSubmovements> {
    return varyHumanSubmovements(context, props);
  }

  /**
   * How a performer recruits a chain of segments, proximal to distal: a
   * novice freezes the distal segments and moves the chain as one coupled
   * block, an elite releases them and starts each after the one before it
   * (Bernstein 1967; Vereijken et al. 1992; Putnam 1993).
   *
   * Segment `i` of `n` keeps `1 - f i / (n - 1)` of its excursion, `f` the
   * frozen share (`MECHANISMS.freezing`); it starts `i l T` seconds after the
   * movement, `l` the lag share (`MECHANISMS.lag`) and `T` its duration; the
   * coupling is `MECHANISMS.coupling` at the skill. All three read the `sequencing`
   * axis.
   *
   * @param context The occurrence's context.
   * @param props The number of segments and the movement's duration.
   * @returns The gains, onsets and coupling, or a `parameter` finding on fewer than one
   *   segment (axis `segments`) or a duration that is not positive (axis
   *   `duration`).
   */
  export function coordination(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.ICoordination,
  ): ReturnType<typeof varyHumanCoordination> {
    return varyHumanCoordination(context, props);
  }

  /**
   * An aimed movement's time and endpoint scatter at the performer's skill.
   *
   * Use it to size a reach's phase (phases read it for an aimed length) or
   * to judge how far a fast movement strays. The time is Fitts's law in its
   * Shannon form, `a + b log2(D / W + 1)` (Fitts 1954; MacKenzie 1992), with
   * the intercept `a` and slope `b` read at the skill on the `speed` axis
   * (`MECHANISMS.intercept`, `MECHANISMS.slope`) and `W` the goal's width,
   * at least `POINT`. The scatter is impulse variability's `k D / T` over
   * that time (Schmidt et al. 1979; `MECHANISMS.submovements`), so a novice
   * is slower and strays more, and a faster movement strays more.
   *
   * @param context The occurrence's context.
   * @param props The distance and the goal's width.
   * @returns The time, scatter and ranges read, or a `parameter` finding on a negative distance
   *   or goal width (axis `distance` or `target`); give 0 or more metres.
   */
  export function accuracy(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IAccuracy,
  ): ReturnType<typeof varyHumanAccuracy> {
    return varyHumanAccuracy(context, props);
  }

  /**
   * A movement in free space at the performer's skill: a swing out of the
   * way, a return to the side, with no goal to stop on.
   *
   * Use it for a transported phase; for a movement that stops on a goal use
   * {@link accuracy}. The time is the performer's Fitts law at the free
   * endpoint tolerance `FREE`, `a + b log2(D / FREE + 1)`.
   *
   * @param context The occurrence's context.
   * @param props The distance; the goal's width is ignored.
   * @returns The time, no scatter, and ranges read, or a `parameter` finding on a negative distance
   *   (axis `distance`); give 0 or more metres.
   */
  export function transport(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IAccuracy,
  ): ReturnType<typeof varyHumanTransport> {
    return varyHumanTransport(context, props);
  }

  /**
   * How early a performer prepares a movement: the posture's anticipatory
   * adjustment before it (Aruin and Latash 1995; `MECHANISMS.anticipation`)
   * and the quiet eye's duration on its target (Vickers 1996;
   * `MECHANISMS.quietEye`), both longer for an elite, on the `anticipation`
   * axis.
   *
   * Use it to start a movement's postural preparation or a look's quiet eye
   * before the movement. Skill sets both leads; the seed changes nothing. No
   * refusal.
   *
   * @param context The occurrence's context.
   * @param props The discipline and the skill.
   * @returns The two leads.
   */
  export function anticipation(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IAnticipation,
  ): IAutoMovieMotionHumanVariation.IAnticipated {
    return varyHumanAnticipation(context, props);
  }

  /**
   * How long a performer takes to answer a stimulus it waits for: a partner's
   * move it follows, a word of command it starts on, a push it feels.
   *
   * Use it wherever a law or an owner waits on a stimulus and its author
   * states no delay, so no owner draws a reaction itself; name the sense the
   * stimulus reaches (`sense`, sight when absent) and what it is (`stimulus`,
   * such as the partner's instant or goal), and give each further reaction to
   * the same stimulus its own `repeat`, so two waits in one act differ while
   * the performer's style holds. The range is that sense's
   * band of `MECHANISMS.reaction`, read on its axis (`reaction`), unless the
   * discipline states its own band. The generic bands are a simple reaction
   * the same at every skill, since simple reaction time does not differ with
   * sport skill (Kida, Oda and Matsumura 2005): 0.213 s seen (Woods et al.
   * 2015), 0.183 s heard and 0.197 s felt, by each sense's within-subject
   * ratio to sight (Shelton and Kumar 2010; Forster et al. 2002). A
   * discipline whose studies measured a skill difference, such as a combat
   * sport's choice reaction, replaces a band with its own citation.
   *
   * A reaction time is positive and skewed toward long times (Luce 1986), so
   * the draw is log-normal with the band's mean and coefficient of variation:
   * the performer's style and the instance's scatter, each a standard normal
   * truncated at two spreads, are combined by the
   * band's `style` share and taken as the log's deviation. The generic bands
   * thus give from about 0.10 s heard to 0.37 s seen, with no floor: a
   * response faster than about 0.1 s anticipates the stimulus rather than
   * reacts to it, which is the author's to state. The same seed gives the same
   * time. No refusal.
   *
   * @param context The occurrence's context.
   * @param props The stimulus's sense and name, the repeat, the discipline
   *   and the skill.
   * @returns The reaction time and the band read.
   */
  export function reaction(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariation.IReaction,
  ): IAutoMovieMotionHumanVariation.IReacted {
    return varyHumanReaction(context, props);
  }

  /**
   * Read a body type's gait, stoop, width, speed and proportions.
   *
   * Pass `gait` to `AutoMovieMotionHumanBase.travel` for a walking route.
   * The profile reports cohort means at a comfortable pace. Speed couples
   * mean step length to mean cadence. The gait uses a Froude number for speed
   * and hip heights for lengths. The proportions read the rig's canonical
   * rest geometry. Unmeasured gait channels use the ordinary walk defaults.
   *
   * Select a toddler aged [2, 3), a child aged [3, 13), an older adult aged
   * [60, 90). The default ages are 2.5, 8 and 75 years. The prosthetic profile
   * is for an adult walking on one prosthesis and defaults to right below-knee.
   * Pregnancy has measured rows at week 12, 25–29.1 and 34.6–38.4. Obesity
   * uses the published BMI groups [30, 35), [35, 40) and 40 or above. The
   * defaults are week 36 and BMI 35. The report cites each cohort measurement.
   *
   * @param context The occurrence whose body supplies the rig measurements.
   * @param props The body type and its details.
   * @returns The gait, posture and proportions, or a `parameter` finding on `age`, `week` or `bmi`
   *   outside the supported cohorts. Give a value in a listed cohort.
   */
  export function profile(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanVariationProfile,
  ): ReturnType<typeof variationProfile> {
    return variationProfile(context, props);
  }
}
