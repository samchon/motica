import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanRepeat,
} from "@automovie/interface";

import { prepareHumanRepeatJointOrbit } from "../internal/repeat-placement/prepareHumanRepeatJointOrbit";
import { prepareHumanRepeatedStroke } from "../internal/repeat-placement/prepareHumanRepeatedStroke";
import { readHumanRepeatLength } from "../internal/repeat-placement/readHumanRepeatLength";
import { readHumanRepeatStart } from "../internal/repeat-placement/readHumanRepeatStart";

/**
 * Repeats a stroke a whole number of times over a window: a wave, a hammer, a
 * saw, a stir, a screwdriver's twist, a hose's sweep, a nod.
 *
 * An out-and-back cycle uses the minimum-jerk share of each half (Flash and
 * Hogan 1985), at rest at its turn and ends. The cycles'
 * periods and amplitudes vary from cycle to cycle by the performer
 * (`AutoMovieMotionHumanVariation.quantity`, each cycle its own draw): the
 * periods fill the window exactly, and the amplitude only shortens the stroke,
 * 12 % for a novice to 3 % for an elite (Bril et al. 2010), so a refusal judged
 * on the nominal stroke never depends on the seed. A centered aim makes equal
 * full-span cycles unless it opts into variation. Each cycle turns from the
 * centre toward both sides and back.
 *
 * Use `of` over a hand something else already holds at the stroke's start (a
 * reach's goal, a gesture's place, a grip) or for a joint stroke such as a nod:
 * it rides on top of that hold and leaves it as it found it. When the hand must
 * travel to the stroke and back as one trajectory (approach, strokes, return),
 * give the stroke as a stage of `AutoMovieMotionHumanReach.arm` instead. Both
 * draw the stroke from one generator, so they never differ in it.
 */
export namespace AutoMovieMotionHumanRepeat {
  /** The bones and signed shares of their clinical excursion. */
  export interface IJointOrbit {
    /** Bones that contribute their flexion and abduction ranges. */
    bones: readonly AutoMovieHumanoidBone[];

    /**
     * The flexion range share at midcycle, in [-1, 1].
     *
     * @minimum -1
     * @maximum 1
     */
    flexion: number;

    /**
     * The abduction range share at three quarters, in [-1, 1].
     *
     * @minimum -1
     * @maximum 1
     */
    abduction: number;
  }

  /**
   * Prepare a repeated joint orbit from fractions of the clinical ranges.
   *
   * Each named bone supplies its range once. An axis absent from the range
   * table contributes zero. The resulting offsets are ready for {@link of}.
   *
   * @param props The bones and each axis's signed fraction.
   * @returns The midcycle and quarter-cycle offset tables in degrees, or
   *   `parameter` findings for a share outside [-1, 1].
   */
  export function jointOrbit(props: IJointOrbit): ReturnType<typeof prepareHumanRepeatJointOrbit> {
    return prepareHumanRepeatJointOrbit(props);
  }

  /**
   * A stroke repeated `count` times from `start` to `end`, each cycle's decisive
   * point named `<events><n>` (n from 1) when a prefix is given: the landing at
   * the cycle's end for a pivot, the turn for every other stroke.
   *
   * An arm stroke is one limb track on the arm over the window, at rest at
   * each cycle's ends and its turn and keyed between them along the stroke's
   * path as closely as the film's refinement needs, each key's goal fitted
   * once on the body beneath at its second. A
   * between, slide, pivot or trace stroke writes the stroke's own limb goal, so
   * the hand is expected at the stroke's start (`start`) as the window opens; a
   * trace runs its closed path once per cycle, on `AutoMovieMotionHumanTrace`'s
   * minimum-jerk path and time-optimal timing stretched over the cycle, scaled
   * about its first point by the cycle's amplitude. A meeting stroke moves the
   * acting performer's role contact along world up by the amplitude's centred
   * sine, on equal cycles at the nominal amplitude that every role shares, so
   * the joined hands stay together (no draw is read). A twist or an aim turns
   * the goal the posture beneath holds (its own, or its posed hand), about the
   * held point or the wrist. A joint stroke adds one track per bone. It swings
   * out and back by the minimum-jerk share, or circles through `angles` at
   * midcycle and `orbit` a quarter cycle later. Each orbit cycle returns to
   * zero added angles and rate at its ends. Either claims no channel, so it
   * composes with the part that holds the hand. The `sine2` envelope scales
   * cycle n's amplitude by sin²(π(n + ½)/count).
   *
   * @param context The occurrence's context.
   * @param props The phases, the stroke, its point, the count, the window, the
   *   envelope and the events prefix.
   * @returns The part: its tracks, claiming no channel, the events
   *   `<events><n>` in seconds from the action start, the defaults the arm's goal reads
   *   and each cycle's amplitude and period draw.
   * Reports `parameter` (axis `count`) for a
   *   count that is not a positive whole number (fix: give a positive whole
   *   count); (axis `end`) for a window that does not move forward (fix: name an
   *   end instant after the start instant); (axis `end`) for a trace whose
   *   nominal cycle is shorter than its path's time-optimal timing at the
   *   hand's rate limits, `feasible` the shortest window (fix: lengthen the
   *   window, make fewer cycles, or shorten the path); as
   *   `AutoMovieMotionHumanTrace.along` refuses a trace's path; (axis
   *   `effector`) for a pivot, slide, twist or aim with no point to stroke
   *   (fix: name the effector); `affordance` (axis `effector.prop`) for a held
   *   prop no hand holds as the stroke begins (fix: take hold of the prop
   *   before the stroke); `participant` (axis `stroke.meeting`) for a meeting
   *   the performer takes no role in (fix: repeat it in a placed performer's
   *   act).
   */
  export function of<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanRepeat.IOf<Instant>,
  ): ReturnType<typeof prepareHumanRepeatedStroke> {
    return prepareHumanRepeatedStroke(context, props);
  }

  /**
   * How long a stroke repeated `count` times lasts in seconds. An authored
   * `cycleSeconds` supplies an exact duration per cycle. With a pace, each
   * cycle travels the stroke's excursion out and back, at the pace (the
   * defaults key `repeat.speed` when absent, Starke and Baber 2017's sawing).
   * The excursion is the distance between a between stroke's two targets, a
   * slide's travel, or the arc a pivot's face sweeps about the wrist or the
   * elbow on the entry posture, or a meeting's amplitude. A trace runs its
   * closed path once per cycle instead, never faster than the path's
   * time-optimal timing at the hand's rate limits
   * (`AutoMovieMotionHumanTrace.length`).
   *
   * Skill and seed change nothing here: it paces the nominal stroke, which
   * `of`'s varied cycles never exceed.
   *
   * @param context The occurrence's context.
   * @param props The stroke, its point (for a pivot), the count and its pace or cycle seconds.
   * @returns The duration in seconds, or a refusal with no duration.
   * Reports `parameter` (axis `count`) for a
   *   count that is not a positive whole number (fix: give a positive whole
   *   count); (axis `speed`) for a pace that is not positive (fix: give a
   *   positive pace in metres per second); (axis `stroke`) for a twist, an aim
   *   or a joint stroke, whose effector travels no distance to pace (fix: give
   *   the window's seconds outright).
   */
  export function length(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanRepeat.ILength,
  ): ReturnType<typeof readHumanRepeatLength> {
    return readHumanRepeatLength(context, props);
  }

  /**
   * Where a stroke starts, as a frame target an approach goal can take: a
   * between stroke's first goal's target, a slide's or a pivot's goal, a
   * trace's first point (`AutoMovieMotionHumanTrace.start`), a meeting's role
   * contact frame.
   *
   * Use it as the target of the goal that brings the hand to the stroke before
   * `of` takes over. Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The stroke.
   * @returns The first point's frame, or a refusal with no frame.
   * Reports `parameter` (axis `stroke`) for a
   *   twist, an aim or a joint stroke, which start wherever the hand or the
   *   joint is (fix: approach the goal the hand holds the tool at instead).
   */
  export function start(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanRepeat.IStart,
  ): ReturnType<typeof readHumanRepeatStart> {
    return readHumanRepeatStart(context, props);
  }
}
