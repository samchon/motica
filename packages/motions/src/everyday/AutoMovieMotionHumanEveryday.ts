import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBrace,
  IAutoMovieMotionHumanCrouch,
  IAutoMovieMotionHumanEffectorBack,
  IAutoMovieMotionHumanEffectorForearm,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanHeadTilt,
  IAutoMovieMotionHumanKneel,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanShiftStandingWeight,
  IAutoMovieMotionHumanSit,
  IAutoMovieMotionHumanStand,
  IAutoMovieMotionHumanSwipeTouchscreen,
  IAutoMovieMotionHumanTypeText,
} from "@automovie/interface";

import { everydayBrace } from "../internal/everyday/everydayBrace";
import { everydayCrouch } from "../internal/everyday/everydayCrouch";
import { everydayGesture } from "../internal/everyday/everydayGesture";
import { everydayHeadTilt } from "../internal/everyday/everydayHeadTilt";
import { everydayKneel } from "../internal/everyday/everydayKneel";
import { everydayLeanOn } from "../internal/everyday/everydayLeanOn";
import { everydayLook } from "../internal/everyday/everydayLook";
import { everydayPointAt } from "../internal/everyday/everydayPointAt";
import { everydayShiftStandingWeight } from "../internal/everyday/everydayShiftStandingWeight";
import { everydaySit } from "../internal/everyday/everydaySit";
import { everydayStand } from "../internal/everyday/everydayStand";
import { everydaySwipeTouchscreen } from "../internal/everyday/everydaySwipeTouchscreen";
import { everydayTypeText } from "../internal/everyday/everydayTypeText";

/**
 * Everyday action templates for stance, seated posture, gestures and tasks.
 */
export namespace AutoMovieMotionHumanEveryday {
  /** An environmental support and the timing of a standing lean onto it. */
  export interface ILeanOn {
    /** The back for a wall behind the performer or a forearm for a counter or rail. */
    effector:
      | IAutoMovieMotionHumanEffectorBack
      | IAutoMovieMotionHumanEffectorForearm;

    /** The support's contact point and outward normal, defined by the frame's +Y. */
    target: IAutoMovieMotionFrameTarget;

    /** Preferred tilt away from upright, degrees. The support fit may adjust it. */
    angle: number;

    /** Seconds to move from the standing entry onto the support. */
    approach: number;

    /** Seconds to bear on the target. */
    hold: number;

    /** Seconds to leave the support and return to standing. */
    recovery: number;
  }

  /**
   * Leans on a wall, counter or rail before returning to the entry stance.
   *
   * The soles stay on their entry plants. At `contact`, the upper back meets
   * a wall behind the body or the forearm meets a counter or rail ahead. At
   * `release`, the upper body leaves the support. A cut to `stand` opens when
   * recovery ends. The support fit resolves the posture against all active
   * contacts following Bouyarmane and Kheddar's multi-contact stances (2010).
   * The caller supplies the inclination and timing for the staged action.
   *
   * @param context The standing performer, contact frame, tilt and phase lengths.
   * @returns The lean with its bearing window and standing exit, or a finding of `base` for an entry outside standing
   *   or without both feet planted, `affordance` on `effector.side` when the
   *   bearing arm's hand is occupied, `parameter` on a nonpositive angle or
   *   phase length, or the refusals from {@link AutoMovieMotionHumanBase.support}.
   * @see https://members.loria.fr/kbouyarmane/RSJ_2010.pdf
   * @mechanics delegated
   */
  export function leanOn(
    context: IAutoMovieMotionHumanActionContext<ILeanOn>,
  ): ReturnType<typeof everydayLeanOn> {
    return everydayLeanOn(context);
  }

  /**
   * Set a lowered, staggered stance with the palms raised toward an expected force.
   *
   * The rear foot lands at `set`, 0.5 seconds after the start, and the stance
   * holds for the remainder of the action. The force comes from `target` or
   * from straight ahead.
   *
   * @param context The performer, force source, kind of brace and total duration.
   * @returns The prepared brace with its `set` event and foot contacts, or the usable motion and findings from an inadmissible entry or balance request.
   * @mechanics delegated
   */
  export function brace(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBrace.IParams>,
  ): ReturnType<typeof everydayBrace> {
    return everydayBrace(context);
  }

  /**
   * Lower onto the requested knee support, hold, and rise if requested.
   *
   * @param context The performer, support, kneeling style and hold.
   * @returns The kneel and its settling events, or entry, support or hold findings.
   * @mechanics delegated
   */
  export function kneel(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKneel.IParams>,
  ): ReturnType<typeof everydayKneel> {
    return everydayKneel(context);
  }

  /** A timed pointing phrase with a free hand and a live target frame. */
  export interface IPointAt {
    /** The free hand that points. */
    side: AutoMovieHumanSide;

    /** The target whose origin the index finger aims at. */
    target: IAutoMovieMotionFrameTarget;

    /**
     * Positive seconds from entry until the finger points at the target.
     * @exclusiveMinimum 0
     */
    approach: number;

    /**
     * Positive seconds from the point until the arm has returned to entry.
     * @exclusiveMinimum 0
     */
    recovery: number;
  }

  /**
   * Point at a target and return the arm to entry.
   *
   * `point` marks the aim and is decisive. The index finger follows the target
   * while the aim is active. `relax` marks the return and opens the exit cut.
   * The target and cue times stay fixed across skill and seed.
   *
   * @param context The performer, free hand, target frame and cue lengths.
   * @returns The pointing phrase, or findings for an occupied or supporting hand, a
   *   nonpositive phase length, or a target or pose refused by `Reach.point`.
   * @mechanics delegated
   */
  export function pointAt(
    context: IAutoMovieMotionHumanActionContext<IPointAt>,
  ): ReturnType<typeof everydayPointAt> {
    return everydayPointAt(context);
  }

  /**
   * Prepare a gesture on the entry support or over a carrier.
   *
   * `strokeStart` and `strokeEnd` bound the meaningful movement. The hold
   * begins at `strokeEnd` and lasts until `retract`.
   * The carrier continues to write the channels the gesture leaves free.
   *
   * @param context The performer, gesture kind, effort and optional target.
   * @returns The prepared gesture and its named stroke boundaries.
   * @throws {Error} When the gesture's count, hold, bow
   *   depth, target or aimed hand shape is inadmissible, or a hand path fails.
   * @mechanics delegated
   */
  export function gesture(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGesture.IParams>,
  ): ReturnType<typeof everydayGesture> {
    return everydayGesture(context);
  }

  /**
   * Sit on the declared seat and hold the resulting posture.
   *
   * The seat takes the body at `seatContact`, the decisive event. A high or
   * astride seat uses the mount's contacts and the seat may move on a carrier.
   *
   * @param context The performer, seat, requested back, legs and hold.
   * @returns The prepared sit, ending on the seated base.
   * @throws {Error} When the seat, entry, supports or
   *   limb paths cannot admit the requested sit.
   * @mechanics delegated
   */
  export function sit(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSit.IParams>,
  ): ReturnType<typeof everydaySit> {
    return everydaySit(context);
  }

  /**
   * Type the text with both index fingers from the entry posture.
   *
   * The keyboard's `homeRow` places the keys and its `keys` surface spans
   * them. The performer keeps the entry supports. `press1` onward follow the
   * performer's seeded timing. `pauseAfter` extends the gap after its key.
   *
   * @param context The performer, keyboard, text and optional pause.
   * @returns The prepared typing posture, supports and key events.
   * @throws {Error} When the text or pause is invalid,
   *   the keyboard is out of reach or a cover crosses the fingertip path.
   * @mechanics delegated
   */
  export function typeText(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTypeText.IParams>,
  ): ReturnType<typeof everydayTypeText> {
    return everydayTypeText(context);
  }

  /** A fixed screen swipe with explicitly staged approach and withdrawal. */
  export interface ISwipeTouchscreen extends IAutoMovieMotionHumanSwipeTouchscreen {
    /** Seconds from the entered hand pose to the glass. */
    approach: number;

    /** Seconds to return to the entered hand pose after release. */
    withdraw: number;
  }

  /**
   * Reach a fixed screen, swipe along its local X axis and withdraw.
   *
   * The free index pad bears without load from `touchIn` through `touchOut`.
   * The performer retains the entry stance. All three intervals use authored
   * seconds. With no `duration`, the stroke takes the measured mean 0.2851 s.
   * A cut can leave once `withdrawn` has returned the hand to its entry pose.
   *
   * @param context The performer, screen, endpoints and three phase durations.
   * @returns The prepared hand tracks, touch window and recovery cut.
   * @throws {Error} For invalid seconds, an occupied hand,
   *   an unsuitable screen, an unreachable pad position or a hand crossing the glass.
   * @see https://doi.org/10.1080/00140139.2017.1313457
   * @mechanics delegated
   */
  export function swipeTouchscreen(
    context: IAutoMovieMotionHumanActionContext<ISwipeTouchscreen>,
  ): ReturnType<typeof everydaySwipeTouchscreen> {
    return everydaySwipeTouchscreen(context);
  }

  /**
   * Stand quietly for `hold` seconds (1.5 when absent): both feet planted
   * where the entry left them (or landed beside each other from the air), the
   * pelvis settling over them in up to 0.5 s, the free arms hanging relaxed
   * and the body swaying a few millimetres. Existing held props stay in grip.
   *
   * Use it between actions that move the body, or to hold a performer still
   * in a shot. To stand while doing something with the arms or head, give
   * that action instead: it is performed on a standing base already.
   *
   * `hold` stays fixed at any skill or pace. `sway` is the RMS displacement in
   * metres along each horizontal axis: 3 mm at elite skill up to 4.8 mm at
   * novice skill when absent, zero for stillness. The seed changes the sway
   * path while keeping the entry, end and plants exact. `on.prop` names the
   * moving support; when absent the feet keep their entry supports. The sway
   * follows quiet-standing measurements from Prieto et al. (1996) and
   * skill-dependent balance from Perrin et al. (2002).
   *
   * Events: `settled` once the pelvis has settled over the feet.
   *
   * @example
   *   AutoMovieMotionHumanChain.subject("anna")
   *     .walk({ to: { x: 0, y: 0, z: 2 } })
   *     .stand({ hold: 2 });
   * @param context The occurrence, with the hold, sway and support bound.
   * @param side The side that signs lateral sway, the right when absent; the
   *   left mirrors only the lateral sway on the same seed.
   * @returns The stand or findings on `hold` or `sway`
   *   (positive seconds, nonnegative metres); `base` on `base` from a seated
   *   or lying entry, or a body entering too far above the floor to settle.
   * @mechanics delegated
   */
  export function stand(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStand.IParams>,
    side: AutoMovieHumanSide = "right",
  ): ReturnType<typeof everydayStand> {
    return everydayStand(context, side);
  }

  /**
   * Tilt the head toward one shoulder, hold, and return, over the entry
   * posture or a carrier that yields its head.
   *
   * One lateral roll peaks at `stroke`, holds, and returns from `relax`: rise,
   * hold and return take equal thirds of the duration, 0.9 s when absent.
   * Hadar, Steiner and Clifford Rose (1985, J Nonverbal Behav 9:214) observed
   * single-direction head movements during conversational listening. The 20
   * degree cap and the 0.9 s phrase are provisional, missing the amplitude and
   * duration of a listener's lateral head tilt. The 0.6 s minimum leaves 0.2 s
   * for the carrier's fade at each end. Without a duration, manner may vary
   * the hold.
   *
   * Events: `ready`, `strokeStart`, `stroke` and `relax`.
   *
   * @see https://doi.org/10.1007/BF00986881
   * @param context The occurrence, with the roll, duration and manner bound.
   * @returns The prepared tilt.
   * @throws {Error} `parameter` when `degrees` is
   *   outside [-20, 20] or the duration is below 0.6 s.
   * @mechanics delegated
   */
  export function headTilt(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHeadTilt>,
  ): IAutoMovieMotionHumanPrepared {
    return everydayHeadTilt(context);
  }

  /**
   * Turn the eyes, head and trunk to a target, at once or, when cued by
   * something seen or heard, after the performer's reaction time: the
   * orienting response of a bystander.
   *
   * The feet stay where they are (a stand, or the carried body under an
   * overlay), and the gaze is `AutoMovieMotionHumanLook.at`: eyes, head and
   * trunk recruited in that order, the target tracked while the look lasts.
   * Use the gaze layer to look while doing something else; this template is
   * for a gaze that is the whole performance or that must turn the trunk.
   *
   * An uncued look at a target outside the attended field, 60 degrees either
   * side of the heading (the binocular field's half width, Strasburger,
   * Rentschler and Juttner 2011, J Vis 11(5):13), is refused: declare the cue
   * that draws it. A cue delays the shift by a simple reaction to its sense
   * (`AutoMovieMotionHumanVariation.reaction`: `seen` by sight, `signal` by
   * hearing). The turn lasts as long as the slowest part takes
   * (`AutoMovieMotionHumanLook.measure`), and the look then holds the
   * performer's draw of about two fixations, 0.6 s (Henderson 2003, Trends
   * Cogn Sci 7:498), unless the author states the duration. A duration
   * shorter than the wait and the turn ends the turn where it ends.
   *
   * Events: `gazeOn` when the eyes reach the target and `settled` when the
   * head and trunk end their turn (both `AutoMovieMotionHumanLook.at`'s).
   *
   * @param context The occurrence, with the target, recruit, cue and duration
   *   bound.
   * @returns The prepared look, or a finding of `parameter` on `yaw` when an uncued
   *   target lies outside the attended field, or on `duration` when it is not
   *   positive.
   * @mechanics delegated
   */
  export function look(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLook.IParams>,
  ): ReturnType<typeof everydayLook> {
    return everydayLook(context);
  }

  /**
   * Shift the weight sideways with both feet planted: the hips travel `by`
   * metres toward the performer's left (negative, the right) with the trunk
   * upright, hold, and return when a return time is given.
   *
   * A force-plate study of prolonged standing observed spontaneous lateral
   * shifts with both feet on the ground (https://stacks.cdc.gov/view/cdc/224979);
   * centre-of-pressure shifts (https://pubmed.ncbi.nlm.nih.gov/9924098/)
   * reflect the force distribution. With no duration the transfer takes the
   * performer's draw of about 0.8 s (provisional). The support is convex and
   * the hips travel straight, so a centre over the feet at the full shift is
   * over them all the way; a shift that carries it off the feet is refused.
   *
   * Cases: a held shift (`hold` alone) and a shift and return (`hold` and
   * `returnSeconds`).
   *
   * Events: `shifted` when the hips arrive, and on a return `release` when
   * they leave and `returned` at the end.
   *
   * @param context The occurrence, with the distance and timing bound.
   * @returns The prepared shift, or a finding of `parameter` when a time or the
   *   distance is out of range or the shifted centre leaves the feet; `base`
   *   when the entry is not standing.
   * @mechanics delegated
   */
  export function shiftStandingWeight(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanShiftStandingWeight>,
  ): ReturnType<typeof everydayShiftStandingWeight> {
    return everydayShiftStandingWeight(context);
  }

  /**
   * Crouch or squat in place: the hips sink over the planted feet to the knee
   * flexion the depth names, the trunk inclines over the feet, the palms bear
   * on the thighs above the knees, the body holds, then stands again.
   *
   * The depth is a knee flexion, so one depth fits every body: `partial` is
   * the parallel squat of about 100 degrees (Escamilla 2001, Med Sci Sports
   * Exerc 33:127), `full` the deep squat at the knee's range end of 150
   * degrees, inside the 141.6 degrees measured in kneeling (Acker et al. 2011,
   * J Arthroplasty 26:319) and below the 157 +- 6 degrees of a heels-up squat
   * (Hemmerich et al. 2006, J Orthop Res 24:770). The legs, the heel's rise
   * and the joints' order are `AutoMovieMotionHumanTrunk.crouch`'s, which
   * refuses a full squat with flat heels. The trunk inclines 34.7 degrees in a
   * partial squat (Kasahara et al. 2024, doi:10.5114/jhk/183066) and 32.9 in a
   * full one (Endo, Miura and Sakamoto 2020, doi:10.1589/jpts.32.391). The
   * palms bear on the thighs' fronts above the knees (Kingma, Faber and van
   * Dieen 2016, J Biomech 49:881) from the lowest pose until the rise.
   *
   * The descent takes 1.0 s for a partial squat (half a self-paced repetition,
   * Hannan and King 2022, Int J Sports Phys Ther 17:1075) and 1.22 s for a
   * full one, the square root of its greater knee travel (Flash and Hogan
   * 1985), at a hip height of 0.53 of the 1.753 m reference stature (Winter;
   * Fryar et al. 2021), scaled by dynamic similarity (Alexander 1984). The
   * manner times the moving phases; the hold lasts `hold` seconds, 1 when
   * absent, and the rise as long as the descent.
   *
   * Cases: a parallel squat (`depth: "partial"`, heels flat) and a deep squat
   * (`depth: "full"`, heels up).
   *
   * Events: `descend` at the start, `lowest` and `ascend`.
   *
   * @param context The occurrence, with the depth, heels, hold and manner
   *   bound.
   * @returns The prepared crouch, or a finding of `parameter` on `hold` when it is
   *   negative or the requested depth exceeds the hip's range.
   * @mechanics delegated
   */
  export function crouch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrouch.IParams>,
  ): ReturnType<typeof everydayCrouch> {
    return everydayCrouch(context);
  }
}
