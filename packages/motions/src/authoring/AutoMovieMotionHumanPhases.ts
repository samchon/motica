import type {
  AutoMovieMotionHumanTimingPause,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPhasesBeats,
  IAutoMovieResult,
  IAutoMovieMotionPhases,
} from "@automovie/interface";

import { prepareHumanBeatClock } from "../internal/beat-clock/prepareHumanBeatClock";
import { prepareHumanBeatSequence } from "../internal/beat-clock/prepareHumanBeatSequence";
import { fitHumanPhaseDuration } from "../internal/phase-clock/fitHumanPhaseDuration";
import { partitionHumanPhaseDuration } from "../internal/phase-clock/partitionHumanPhaseDuration";
import { prepareAuthoredHumanPhase } from "../internal/phase-clock/prepareAuthoredHumanPhase";
import { prepareAuthoredHumanPhaseSequenceResult } from "../internal/phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { prepareHumanPhaseProgress } from "../internal/phase-clock/prepareHumanPhaseProgress";
import { readHumanPhasePause } from "../internal/phase-clock/readHumanPhasePause";
import { readHumanPhaseSpan } from "../internal/phase-clock/readHumanPhaseSpan";
import { repeatHumanPhases } from "../internal/phase-clock/repeatHumanPhases";

/**
 * Times a person's action: lays out its phases on one clock, so every part of
 * the body, a held prop and a partner move on the same named instants.
 *
 * Every law starts here. Use `of` for one reach to a contact and back (take a
 * cup, press a button, touch a face), and `sequence` for any other shape (a
 * throw's wind-up, stride and release; a climb's rungs). Read the result
 * through its members: `time` for an instant's second, `ratio` for
 * minimum-jerk progress between two instants, `influence` for a modifier's weight window,
 * and `shape` for a value keyed at instants (a joint angle that rises and
 * falls). For a value driven by something other than time (an arch that
 * follows a hand's angle), use `prepareProgress`. Name instants, never shares or
 * seconds, in every command that takes the phases.
 *
 * A phase's length may be seconds; an aimed movement (`IAutoMovieMotionHumanPhasesAimed`:
 * its distance and the target's width, timed by Fitts's law); a movement in
 * free space (`IAutoMovieMotionHumanPhasesTransport`: its distance); a span
 * of another entity's cycle (`IAutoMovieMotionPhasesCycleSpan`: posting on a
 * horse's stride, pedalling); a body-scaled length
 * (`IAutoMovieMotionHumanPhasesScaled`); or the second the phase must end at
 * (`IAutoMovieMotionPhasesAt`: a catch's contact at an intercept). An
 * `action-tempo` length takes the action's time scale alone when a movement
 * must keep its resulting seconds under the rest of the performer's manner.
 *
 * For `type: "scaled"`, choose `hipHeight`, `legLength` or `stature` in
 * `by`. Set `reference` to that measurement in metres and `duration` to the
 * phase length in seconds at that size. The length before manner is
 * `duration * sqrt(measure / reference)`. Leg length is thigh plus shank,
 * from hip joint to ankle. Body scaling adds no skill variation.
 *
 * Variation: the performer's skill times an aimed or transported phase by
 * its own Fitts law (`AutoMovieMotionHumanVariation.accuracy` and
 * `transport`: a novice slower, an elite faster), and a ranged phase is its
 * range read at the skill with the performer's style and the instance's
 * scatter (`AutoMovieMotionHumanVariation.quantity`). The manner then scales
 * every moving phase, a timed or ranged one included, by its tempo and
 * stretches the holds (the `still` phases) by its hold factor. A fixed, cycle
 * or pinned phase keeps its length, and the phases before a pinned one absorb
 * their variation. The same seed gives the same phases. Progress between
 * instants, an influence's ramps and a shape's spans are minimum-jerk (Flash
 * and Hogan 1985).
 *
 * The example lays out a cup pick-up: a 0.4 m approach, a half-second hold
 * and a release as long as the approach, then reads where the hand is between
 * the approach and the contact.
 *
 * @example
 *   const timing: ReturnType<typeof AutoMovieMotionHumanPhases.of> = AutoMovieMotionHumanPhases.of(context, {
 *     approach: { type: "transport", reach: 0.4 },
 *     hold: 0.5,
 *   });
 *   if (!timing.success) return timing;
 *   const phases: typeof timing.value = timing.value;
 *   const contact: number = phases.time("contact"); // seconds from the start
 *   const halfway: number = phases.ratio("approach", "contact")(
 *     contact / 2,
 *   ); // minimum-jerk progress in [0, 1]
 */
export namespace AutoMovieMotionHumanPhases {
  /**
   * Lays out one reach to a contact and back on one clock: an optional wait,
   * the approach, a hold and the release.
   *
   * Use it for any action that goes to one contact and comes back; for any
   * other shape use {@link sequence}. The release takes the approach's length
   * when absent; the wait and the hold are none when absent. The instants are
   * `start`, `approach`, `contact`, `release` and `end`, the clock phrase's
   * `strokeStart`, `stroke` and `strokeEnd` by their other names, so a partner
   * or an interrupt may name either; each of `names` (`{ contact: "offered" }`)
   * is one more name for its instant and one more event. The events are the
   * phrase's instants and these names.
   *
   * @param context The action's context, whose performer, manner draws and
   *   tempo time the moving phases.
   * @param spec The phases.
   * @returns The phases or the findings for a negative length
   *   (axis `spec.<phase>`), a scaled `duration` below zero or `reference` at
   *   or below zero (axis `spec.<phase>.<field>`), when every length is 0
   *   (axis `spec`), on a name that repeats an instant (axis
   *   `spec.names.<instant>`), or on a cycle span that does not close after it
   *   opens (axis `spec.<phase>.end`);
   *   `participant` on a cycle span whose entity or cycle the context cannot
   *   read, or whose cycle stops first (axis `spec.<phase>`). Each refusal's
   *   `fix` names the repair: a length of 0 or more seconds, an approach with
   *   length, an added name no instant takes.
   */
  export function of<Alias extends string = never>(
    context: IAutoMovieMotionHumanActionContext,
    spec: IAutoMovieMotionHumanPhases.ISpec<Alias>,
  ): ReturnType<typeof prepareAuthoredHumanPhase<Alias>> {
    return prepareAuthoredHumanPhase<Alias>(context, spec);
  }

  /**
   * Lays out named phases in order on one clock, for an action whose shape is
   * not a single reach (a climb's rungs, a throw's wind-up, stride and
   * release).
   *
   * Use it for every action that is not a single reach. Each phase's name is
   * an instant at its opening second, `start` opens the first and `end` closes
   * the last, so the instants are the running sum of the lengths; mark a
   * first phase `event: false` so it does not repeat `start` as an event. The
   * manner scales the moving phases by its tempo and the `still` phases by its
   * hold factor, as {@link of} does; a `fixed` phase keeps its seconds. A
   * phase with `event: false` is an instant but no event, and each of `names`
   * is one more name for its instant.
   *
   * @param context The action's context, whose performer, manner draws and
   *   tempo time the moving phases.
   * @param props The phases in order.
   * @returns The phases, whose instants are the given names, `start`, `end`
   *   and the added names. Failure carries no clock. A `parameter` finding
   *   identifies a repeated or
   *   reserved name (axis `phases[i].name`), a negative length (axis
   *   `phases[i].length`), a scaled `duration` below zero or `reference` at
   *   or below zero (axis `phases[i].length.<field>`), phases of no length
   *   at all (axis `phases`), a name that repeats an instant (axis
   *   `names.<instant>`), or a cycle span that does not close after it opens
   *   (axis `phases[i].length.end`);
   *   `participant` on a cycle span whose entity or cycle the context cannot
   *   read, or whose cycle stops first (axis `phases[i].length`); `parameter`
   *   on a phase pinned to end before it opens (axis `phases[i].length`).
   */
  export function sequence<
    Name extends string,
    Alias extends string = never,
  >(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPhases.ISequence<Name, Alias>,
  ): ReturnType<typeof prepareAuthoredHumanPhaseSequenceResult<Name, Alias>> {
    return prepareAuthoredHumanPhaseSequenceResult<Name, Alias>(context, props);
  }

  /**
   * Lay out the same clock as {@link sequence} and return a refusal when a
   * phase, anchor or alias cannot be timed.
   */
  export function sequenceResult<Name extends string, Alias extends string = never>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPhases.ISequence<Name, Alias>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPhases<Name | "start" | "end" | Alias>, IAutoMovieMotionError, null> {
    return prepareAuthoredHumanPhaseSequenceResult(context, props);
  }

  /**
   * Split a measured duration into authored shares before laying out phases.
   *
   * Shares are independent and may overlap or extend beyond the duration.
   * Each resulting phase still takes its own fixed, moving or holding timing.
   */
  export function partition<const Shares extends readonly number[]>(
    duration: number,
    shares: Shares,
  ): { -readonly [Index in keyof Shares]: number } {
    return partitionHumanPhaseDuration<Shares>(duration, shares);
  }

  /**
   * Allocate an opening inside the total and retain at least the minimum tail.
   *
   * An opening that exhausts the total is clipped. A positive minimum can
   * extend the tail beyond the nominal total, such as a mandatory rest. The
   * clipping follows OpenTimelineIO `TimeRange::clamped` (`363d71e`,
   * `src/opentime/timeRange.h`).
   */
  export function fit(
    total: number,
    opening: number,
    minimum: number | undefined = undefined,
  ): IAutoMovieMotionHumanPhases.IFittedDuration {
    return fitHumanPhaseDuration(total, opening, minimum);
  }

  /** Read the elapsed seconds between two named clock instants. */
  export function span<Instant extends string>(
    phases: IAutoMovieMotionPhases<Instant>,
    start: NoInfer<Instant>,
    end: NoInfer<Instant>,
  ): number {
    return readHumanPhaseSpan<Instant>(phases, start, end);
  }

  /**
   * Prepare numbered events and advancing keys for repeated authored legs.
   *
   * Each arrival can hold its value until the next departure. Keys that do
   * not advance beyond the preceding authored key are excluded after timing.
   * Patterned event schedules follow Godot's `Animation::track_get_key_indices_in_range`
   * looped key ranges (`7c97c297`, `scene/resources/animation.cpp`).
   */
  export function repeat<Value>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPhases.IRepeatedSpec<Value>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPhases.IRepeated<Value>, IAutoMovieMotionError, null> {
    return repeatHumanPhases<Value>(context, props);
  }

  /**
   * The seconds of a named pause (`AutoMovieMotionHumanTimingPause`), the
   * length a screenplay names for a hold or a short phase: `none` no time,
   * `brief` an interrupt's smooth blend, `beat` one swing of a wave, `long` a
   * held pose. Use it as a still phase's `length` in `sequence`. Skill and seed
   * change nothing. No refusal.
   *
   * @param name The pause's name.
   * @returns Its seconds.
   */
  export function pause(name: AutoMovieMotionHumanTimingPause): number {
    return readHumanPhasePause(name);
  }

  /**
   * Progress through a span of a scalar other than time: 0 at `from`, 1 at
   * `to`, held beyond both, and minimum-jerk (Flash and Hogan 1985) or linear
   * between. A shape driven by an angle or a distance reads it as phases read
   * a share of time, and the span may run either way.
   *
   * Use it to drive a shape by a joint angle or a distance, such as a hand
   * that opens as a door swings; for a share of time, use the phases' own
   * `share`. Skill and seed change nothing.
   *
   * @param props The span's two ends and the profile.
   * @returns A reader of progress in [0, 1], or a finding on `to` when the ends coincide.
   */
  export function prepareProgress(
    props: Omit<IAutoMovieMotionHumanPhases.IProgress, "value">,
  ): ReturnType<typeof prepareHumanPhaseProgress> {
    return prepareHumanPhaseProgress(props);
  }

  /**
   * Prepare beat, bar and accent times from a tempo or cue track.
   *
   * At a fixed tempo, beat `k` from zero falls at `offset + k * (60 / bpm)`.
   * A cue source reads the first `count` matching events in track order and
   * subtracts the action's film offset. Cues up to 1 ns before the start are
   * placed at zero. `exact` (default) retains these times. `regularized`
   * spaces beats evenly between the first and last selected cues.
   * The first beat opens a bar. Accent positions are one-based within a bar.
   *
   * Use each span as a phase length. To sample its phase, call
   * `prepareProgress` with `from` and `to` set to its two beat times and
   * `shape: "linear"`.
   *
   * Modeled on Tone.js `b48d299`, `Tone/core/clock/Transport.ts`.
   *
   * @param context The action's film offset and cue-track reader.
   * @param props The source, meter, accents and count.
   * @returns Beat, bar and accent times in action seconds, and consecutive spans.
   * @throws {Error} `parameter` for a nonpositive tempo,
   *   an invalid count, meter or accent, or a nonpositive beat interval.
   *   A cue source refuses with `participant` for a missing track or no
   *   matching cues from the start, and `parameter` for too few matches.
   */
  export function beats(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPhases.IBeats,
  ): IAutoMovieResult<IAutoMovieMotionHumanPhasesBeats, IAutoMovieMotionError, IAutoMovieMotionHumanPhasesBeats | null> {
    return prepareHumanBeatClock(context, props);
  }

  /**
   * Place a fixed lead-in before each beat and hold after the last one.
   *
   * The first beat needs a positive lead from the action start. The last
   * interval sets the tail length, or the given BPM when there is one beat.
   * The lead-ins name `lift1`, `lift2`, and so on, and the cues name `beat1`,
   * `beat2`, and so on. Action tempo and manner leave their seconds fixed.
   */
  export function beatSequence(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanPhases.IBeatSequenceSpec,
  ): IAutoMovieResult<IAutoMovieMotionHumanPhases.IBeatSequence, IAutoMovieMotionError, IAutoMovieMotionHumanPhases.IBeatSequence | null> {
    return prepareHumanBeatSequence(context, props);
  }
}
