import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanConversation,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { planGroupGlances } from "../internal/gaze/planGroupGlances";
import { prepareHumanGlances } from "../internal/gaze/prepareHumanGlances";
import { prepareHumanLookAim } from "../internal/gaze/prepareHumanLookAim";
import { prepareHumanLookAt } from "../internal/gaze/prepareHumanLookAt";
import { prepareHumanLookTilt } from "../internal/gaze/prepareHumanLookTilt";
import { prepareHumanOrientingResponse } from "../internal/gaze/prepareHumanOrientingResponse";
import { prepareMeasureHumanGaze } from "../internal/gaze/prepareMeasureHumanGaze";
import { readHumanGazeShare } from "../internal/gaze/readHumanGazeShare";

/**
 * Turns the gaze: the eyes' lines brought onto a target, with the eyes, the
 * head and the trunk recruited in that order as the target lies farther from
 * where the body faces.
 *
 * Gaze shifts recruit the eyes first and the head only beyond about 15 degrees
 * of eccentricity (Freedman 2008, Exp Brain Res 190:369), and large turns
 * recruit the eyes, head and trunk in that order (Hollands, Ziavra and
 * Bronstein 2004, Exp Brain Res 154:261). The split keeps the eyes within the
 * defaults' `gaze.eyeShare` of the head's line, gives the head and neck the
 * rest up to `gaze.headShare` of yaw, `gaze.headDown` down and `gaze.headUp`
 * up, and gives the chest and the lumbar spine the yaw beyond that up to
 * `gaze.trunkYaw`, divided by `trunk.twist.thoracic` and `trunk.twist.lumbar`.
 * What none of them can hold stays on the eyes, clamped to their range, so a
 * target far behind the body is visibly short. The split is a closed form of
 * the target's direction, with no flip detection, and each eye is solved
 * exactly against the head it rides at every second, so the eyes hold the
 * target while the head catches up, as the vestibulo-ocular reflex does.
 *
 * Use it for where a performer looks, for the head's own roll, and for
 * pointing a bone's or a held prop's axis at a target (`aim`). Use
 * `AutoMovieMotionHumanTrunk.turn` for a twist with no target. Proficiency
 * sets the quiet-eye duration when `at` prepares a movement, and proficiency
 * and seed can choose the roll when `tilt` has a range.
 *
 * The example looks at a partner's face for the whole act; the gaze follows
 * the face as the partner moves, since another performer's site is read live.
 *
 * @example
 *   const gaze = AutoMovieMotionHumanLook.at(context, {
 *     phases,
 *     from: "start",
 *     to: "end",
 *     target: { type: "site", entity: "partner", site: "face" },
 *   });
 */
export namespace AutoMovieMotionHumanLook {
  /** The timing and admission inputs of an orienting response. */
  export interface IOrienting {
    /** The frame the gaze turns to. */
    target: IAutoMovieMotionFrameTarget;

    /** The parts the gaze can recruit, automatically when absent. */
    recruit?: IAutoMovieMotionHumanGaze.Recruit;

    /** The stimulus that starts a reaction, immediately when absent. */
    cue?: IAutoMovieMotionHumanLook.IParams["cue"];

    /** Optional horizontal half-width of the uncued field, in degrees. */
    field?: number;

    /** Fixed action seconds, when supplied. */
    duration?: number;

    /** The performer-specific tracking dwell when duration is absent. */
    hold: IAutoMovieMotionHumanVariation.IRange;
  }

  /** The response clock and the variation draws it used. */
  export interface IOriented {
    /** Reaction, turn and tracking intervals in film seconds. */
    phases: IAutoMovieMotionHumanPhases<
      "start" | "react" | "turn" | "track" | "end"
    >;

    /** The reaction and dwell variation entries for the plan. */
    timing: IAutoMovieMotionHumanPreparedPart;
  }

  /**
   * Measure an orienting response and lay out reaction, turn and tracking.
   *
   * Measure the longest recruited turn at the entry posture. An uncued
   * response starts at once and respects a supplied field of attention.
   * A stimulus supplies the matching reaction delay. With an authored total,
   * the reaction and turn are clipped in order and tracking uses the rest.
   *
   * @param context The performer, entry and variation streams.
   * @param props The target, field, cue, recruitment and timing.
   * @returns The phases and their variation reads, or a `parameter` finding on `yaw` outside the
   *   uncued field, or on `duration` for a nonpositive authored duration.
   */
  export function orienting(
    context: IAutoMovieMotionHumanActionContext,
    props: IOrienting,
  ): ReturnType<typeof prepareHumanOrientingResponse> {
    return prepareHumanOrientingResponse(context, props);
  }

  /**
   * Prepares measuring a gaze shift: the target's direction from the eyes and
   * how long the eyes, the head and the trunk take to turn onto it.
   *
   * The eyes take a saccade of the shift's amplitude, at most twice the
   * defaults' `gaze.eyeShare`, on the main sequence (`gaze.saccadeRate` per
   * degree plus `gaze.saccadeBase`; Bahill, Clark and Stark 1975). The head and
   * the trunk each take `gaze.turnBase` plus `gaze.turnRate` per degree of
   * their own share of the shift (provisional, after Zangemeister and Stark
   * 1981). With a `cue`, the head's and the trunk's
   * times include the lag by which `at` starts them after the eyes, so the
   * slowest part's time is when a cued look settles. The measure is pure: it
   * reads the posture and the target and plans nothing.
   *
   * Use it to size an act's phases around a look before calling `at`: a turn
   * phase as long as the slowest part, or a refusal of a target outside the
   * field a performer attends to. It returns no part.
   *
   * @param context The occurrence's context.
   * @param props The target, the recruit and the cue.
   * @returns The reader, at `t` seconds of the action and on the posture the
   *   shift starts from, the entry's when absent: the direction, degrees, and
   *   the parts' turn times, seconds. A target refusal retains its frame
   *   findings and leaves no measurement.
   */
  export function prepareMeasure(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<
      IAutoMovieMotionHumanLook.IMeasure,
      "target" | "recruit" | "cue"
    >,
  ): ReturnType<typeof prepareMeasureHumanGaze> {
    return prepareMeasureHumanGaze(context, props);
  }

  /**
   * Looks at a frame target over a window: the eyes, then the head, then the
   * trunk turn onto it as `recruit` allows, and turn back by the window's
   * close.
   *
   * Use it for a glance, a look that follows a moving thing, or the gaze of a
   * whole action; give `fall: 0` for a look that holds to the act's end, and
   * `recruit: "eyes"` or `"head"` to keep the trunk out. For a head roll with
   * no target use `tilt`; for a nod or a shake use
   * `AutoMovieMotionHumanRepeat.of` with an aim stroke on the head.
   *
   * Each part turns in and back on its own time, the shift's measure
   * (`prepareMeasure`) at the window's opening on the posture the act was entered in;
   * a stated `rise` or `fall` times the head and the trunk instead, and the
   * eyes on the shorter of it and their own. A ramp too long for the window is
   * shortened with its pair in proportion. A `live` target, the default, is
   * read where each part reaches it and where it starts back, and the gaze is
   * fitted there, so it follows the target between those keys; a `frozen` one
   * is read once, at the window's opening. With a `cue`, a target the performer could not
   * foresee, the eyes start at the window's opening and the head and the trunk
   * `gaze.cuedLag` later, as the saccade leads the head by 25 to 40 ms
   * (Zangemeister and Stark 1982); without one the look is willed toward a
   * known place and every part starts at the opening. A target the shift's
   * measure found on one side keeps the turn on that side when it crosses
   * straight behind the body. The part reports the gaze defaults its recruit
   * reads: the eyes' share and the timing always, the head's shares when the
   * head may join, the trunk's yaw and its spine split when the trunk may
   * join, and the cued lag with a `cue`.
   *
   * With `hanging`, the named arms are let out as a swinging arm is when the
   * shift turns the trunk, so the turn does not carry them across the thighs.
   *
   * With `quiet`, the look is an aimed movement's quiet eye: the window opens
   * early enough that the eyes rest on the target the performer's quiet-eye
   * duration before the movement opens (`AutoMovieMotionHumanVariation.
   * anticipation`, longer for an elite; Vickers 1996), and closes no sooner
   * than its fall after the decisive instant, within the act; the reading is
   * the part's `variations`. Skill reaches the look only there.
   *
   * Fit the gaze on the displayed motion beneath it. A tracking look
   * refines its prepared pursuit between the parts' settled times.
   * The part is joint tracks, each weighed by its part's ramps at `peak`, so
   * the look leaves and returns to the posture before it continuously: the
   * eyes' and, unless `recruit` is `eyes`, the neck's and the head's angles
   * replace those beneath; when the trunk may join (`auto` or `trunk`), its
   * twist is added to the chest and the lumbar spine, and the hanging arms'
   * angles replace theirs. The part's events are `gazeOn`, when the eyes reach
   * the target, and `settled`, when the last part ends its turn.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the target, the recruit, the tracking,
   *   the reaction delay and the hanging arms.
   * @returns The prepared part, or original findings with any gaze tracks
   *   certified before the refusal. `parameter`, as the phases' influence
   *   refuses its window: on `to` when it does not follow `from`, on `rise` or
   *   `fall` when the ramps exceed the window, on `peak` outside 0 to 1 (fix:
   *   close the window after it opens, with ramps that fit and a peak from 0 to
   *   1); and as `AutoMovieMotionHumanFrame.prepareAt` refuses the target (fix: name a
   *   target the act can read).
   */
  export function at<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanLook.IAt<Instant>,
  ): ReturnType<typeof prepareHumanLookAt<Instant>> {
    return prepareHumanLookAt<Instant>(context, props);
  }

  /**
   * Tilts the head toward one shoulder and back over a window, with no target
   * to look at.
   *
   * The roll is a lateral flexion shared half by the neck and half by the head,
   * the two joints of the cervical chain the rig has, added to what the posture
   * before it holds. A nod or a shake is `AutoMovieMotionHumanRepeat.of` with
   * an `aim` stroke on the head.
   *
   * Use it for a quizzical or listening tilt, alone or over a look from `at`; a
   * lean of the whole trunk to the side is `AutoMovieMotionHumanTrunk.lean`.
   * `roll` is in degrees, positive toward the performer's left shoulder. It
   * adds to the entry pose and any earlier look. Choose a number or a range
   * whose full bounds keep that combined pose within the rig's cervical
   * limits. For a free tilt, pass a measured range in degrees to choose the
   * roll by proficiency and optional seeded scatter. The variation owner
   * reads it once, before pose sampling. A number fixes the added roll for
   * every actor.
   *
   * The part is the neck's and the head's added angles
   * (`AutoMovieMotionHumanPose.add`), so it adds to a look's aim; the window's
   * influence weighs the roll. It claims no channel, reads no defaults and
   * emits no events. A range contributes one variation report with its key
   * and chosen roll.
   *
   * @param context The occurrence's proficiency and variation streams.
   * @param props The phases, the window and the roll.
   * @returns The part.
   * @throws {Error} `parameter`, as the phases' influence
   *   refuses its window: on `to` when it does not follow `from`, on `rise` or
   *   `fall` when the ramps exceed the window, on `peak` outside 0 to 1 (fix:
   *   close the window after it opens, with ramps that fit and a peak from 0 to
   *   1).
   */
  export function tilt<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanLook.ITilt<Instant>,
  ): IAutoMovieMotionHumanPreparedPart {
    return prepareHumanLookTilt<Instant>(context, props);
  }

  /**
   * Points a bone's axis, or a held prop's, at a target over a window: a
   * pointing finger, the head's line, a raised torch or muzzle.
   *
   * Use it when an axis must point somewhere and nothing else about the limb
   * is stated: an arm pointing at a distant thing, a torch swung onto a noise.
   * For where a performer looks use `at`, which splits the turn over the eyes,
   * the head and the trunk by their measured shares; for a hand that must
   * arrive at a point use `AutoMovieMotionHumanReach.arm`.
   *
   * The chain of joints from `root` to the bone that carries the axis (the
   * named bone, or the hand that holds the prop as the act begins) turns by the
   * engine's chain aim (`AutoMovieEngineMotionChain.prepareAim`, after Godot's
   * `AimModifier3D` and Unity Animation Rigging's Multi-Aim): each pass shares
   * the remaining turn over the joints by their swing reach, each joint held
   * within its range, so a long chain turns mostly where it is free. A held
   * prop's axis is read in the site's frame through the prop's grip on the
   * hand at the window's opening, so the aim turns the hand with the prop in
   * it. The chain is solved once per key, where the window reaches its full
   * weight and where it starts back, each from the posture the act was
   * entered in, so the result depends on nothing but that posture and the
   * target. A `live` target, the default, is read at each key; a `frozen` one
   * once, at the window's opening. An axis that points straight away from the target turns about
   * the world's up, or about the body's left when the axis itself is vertical.
   * A limb whose goal the chain crosses is held at its fitted angles instead.
   *
   * The part is one joint track per chain bone, its keyed angles replacing
   * those beneath; the window's influence weighs them, so the axis leaves and
   * returns to the posture before it. It reports the default `contact.turn`
   * it judges the aim by and emits no events. Skill and seed change nothing
   * here.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the effector and its axis, the
   *   chain's root, the target, the tracking and the reaction delay.
   * @returns The part, or a `parameter` finding on `root` when the
   *   carrying bone does not descend from it (fix: name the carrying bone or
   *   one of its ancestors); `affordance` on `effector.prop` when no hand holds
   *   the prop as the act begins, and on `effector.site` for a site the prop
   *   does not have (fix: take hold of the prop in an earlier action, or name a
   *   site it has); `parameter`, as the phases' influence refuses its window;
   *   `reach` on `target` when, at the window's full weight, no turn of the
   *   chain within its ranges points the axis within the `contact.turn`
   *   default of the target, with `value` the miss in degrees (fix: start the
   *   chain from a joint nearer the trunk, or turn the body toward the target
   *   first).
   */
  export function aim<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanLook.IAim<Instant>,
  ): ReturnType<typeof prepareHumanLookAim<Instant>> {
    return prepareHumanLookAim<Instant>(context, props);
  }

  /**
   * Plans a conversation's seeded glances: gaze layers that alternate looks at
   * the partner's face and looks away, more on the face while listening than
   * while speaking.
   *
   * Use it for the gaze of a person in a conversation, then hand the layers to
   * the performance's gaze. Use `at` for one look at a fixed target.
   *
   * Each turn starts on the partner's face, as a speaker looks up at a turn's
   * end (Kendon 1967). Dwells on and away are exponential draws, so glances
   * form a Poisson process, with the study's means: speaking 1.82 s on the face
   * and 0.83 s away, listening 3.89 s and 0.29 s (Acarturk et al. 2021, J Eye
   * Mov Res 14(1):1, Table 3). A speaker looks away right 39 %, left 19 %, down
   * 20 %, diagonally 19 % and up 3 % (Table 5); a listener diagonally down. A
   * look away turns the eyes by the defaults' `gaze.eyeShare` to a point at
   * the partner's distance, so the head stays put.
   *
   * Variation: the seed draws the dwells and directions from `random`; a turn
   * with an `anchor` draws from its own keyed stream, so editing another turn
   * leaves it unchanged. The same seed gives the same layers.
   *
   * @param props The participant, the turns, each turn's partner, the stream,
   *   the eye height and whether the last glance releases.
   * @returns The gaze layers in time order, or a `parameter` finding on `turns.start` below
   *   zero, `turns.end` outside the finite seconds after the turn's start, or
   *   `turns.anchor` for an empty or repeated anchor.
   */
  export function glances(
    props: IAutoMovieMotionHumanLook.IGlances,
  ): ReturnType<typeof prepareHumanGlances> {
    return prepareHumanGlances(props);
  }

  /**
   * Plans group glances toward each turn's speaker or addressee.
   *
   * The speaker looks at the authored addressee. Other participants look at
   * the speaker. Each turn uses the seeded cadence of {@link glances} and
   * releases its last glance at the turn's end.
   *
   * @param props The participant, group roster, ordered spans, stream and eye height.
   * @returns Time-ordered gaze requests on the film clock, or a `participant` finding when the viewer,
   *   speaker or addressee is outside the roster. `parameter` for an empty
   *   or repeated participant id, a self-addressed turn, a nonpositive eye
   *   height, an unordered or overlapping turn, an invalid end or anchor.
   */
  export function groupGlances(
    props: IAutoMovieMotionHumanConversation.IGroupGaze,
  ): ReturnType<typeof planGroupGlances> {
    return planGroupGlances(props);
  }

  /**
   * Measures the share of a window in which gaze layers look at a person.
   *
   * Use it to check a conversation's attention, such as how much of a turn a
   * listener spends on the speaker's face; it plans nothing. A layer lasts
   * until its own end or the next layer's start, whichever comes first. It
   * measures the authored attention before blending. Skill and seed change
   * nothing.
   *
   * @param props The layers and the window.
   * @returns The share in [0, 1], or a `parameter` finding on a nonfinite `start`
   *   or an `end` outside the finite seconds after `start`.
   */
  export function share(
    props: IAutoMovieMotionHumanLook.IShare,
  ): ReturnType<typeof readHumanGazeShare> {
    return readHumanGazeShare(props);
  }
}
