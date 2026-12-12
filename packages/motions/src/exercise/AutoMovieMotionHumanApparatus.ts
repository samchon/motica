import type {
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBaseClimbHands,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanRopeTraverseRope,
} from "@automovie/interface";

import { apparatusHold } from "../internal/apparatus/apparatusHold";
import { apparatusMonkeyTraverse } from "../internal/apparatus/apparatusMonkeyTraverse";
import { apparatusRopeSwing } from "../internal/apparatus/apparatusRopeSwing";
import { apparatusRopeTraverse } from "../internal/apparatus/apparatusRopeTraverse";
import { apparatusSwing } from "../internal/apparatus/apparatusSwing";
import { prepareAuthoredTrampolineBounce } from "../internal/trampoline/prepareAuthoredTrampolineBounce";

/** Gymnastics actions on staged apparatus. */
export namespace AutoMovieMotionHumanApparatus {
  /** Apparatus that can carry a bilateral hold. */
  export type Apparatus = "bar" | "rings" | "pommel" | "beam";

  /** A contact site on a named piece of apparatus. */
  export interface ISite extends IAutoMovieMotionFrameTargetSite {
    /** The apparatus's scene subject. */
    entity: string;
  }

  /** A site or a material offset, such as a hand's place along a bar. */
  export type Target = ISite | IAutoMovieMotionFrameTargetOffset<ISite>;

  /** Stage a fixed apparatus hold near the performer's entry posture. */
  export interface IHold {
    /** Selects which body parts bear and how they contact the apparatus. */
    apparatus: Apparatus;

    /** The left hand or foot's contact in the fixture's frame. */
    left: Target;

    /** The right hand or foot's contact in the fixture's frame. */
    right: Target;

    /** Seconds to settle onto both contacts, greater than zero. */
    approach: number;

    /** Seconds to retain the contacts, greater than zero. */
    hold: number;

    /** A preferred posture for the support fit. Omit to use the entry pose. */
    prefer?: IAutoMovieMotionHumanLieDown.IPose;
  }

  /** A body hanging on an entered grip or two co-axial grips. */
  export interface ISwing {
    /** The existing hand contacts on the fixed horizontal hinge. */
    grips: readonly [IGrip, ...IGrip[]];

    /** The entry's angle from bottom, in degrees, between 0 and 180 exclusive. */
    amplitude: number;

    /**
     * Seconds displayed from the opening turning point, positive and finite.
     *
     * @exclusiveMinimum 0
     */
    seconds: number;
  }

  /** A trampoline bed, its bounce settings and the authored window. */
  export interface ITrampolineBounce extends IAutoMovieMotionHumanFlight.IBed {
    /** Seconds through the last landing and settlement. */
    seconds: number;
  }

  /** An entered rope course and its authored release and settlement. */
  export interface IRopeSwing extends Omit<
    IAutoMovieMotionHumanFlight.ISwing,
    "phases" | "start" | "release" | "end"
  > {
    /** Seconds from entry to letting go, as measured by `Flight.swung`. */
    release: number;

    /** Seconds from entry through the landing settlement. */
    seconds: number;
  }

  /** A hanging traverse between fixed named holds. */
  export interface IRopeTraverse extends Pick<
    IAutoMovieMotionHumanBaseClimbHands,
    "body"
  > {
    /** Take these holds in order, starting with the one already gripped. */
    holds: readonly [ISite, ISite, ...ISite[]];

    /** Seconds through the last transfer, at least `Base.measureClimb`'s duration. */
    seconds: number;

    /** Seconds to retain the last grip after the transfer. */
    hold?: number;
  }

  /** A fixed rope, its level bar affordance and signed travel in metres. */
  export interface IMonkeyTraverse extends Omit<
    IAutoMovieMotionHumanRopeTraverseRope,
    "kind" | "style"
  > {
    /** Begin from a completed hanging course on this bar. Omit to mount from standing. */
    entry?: IAutoMovieMotionHumanBase.IHookedTraverseContinuation["entry"];

    /** Signed metres from the standing root's projection or the entered leading grip. */
    along: number;
  }

  /** One hand's entered grip on the apparatus. */
  export interface IGrip {
    /** The hand that bears on the grip. */
    side: "left" | "right";

    /** The grip site, with +X along the hinge for a one-handed swing. */
    target: ISite;
  }

  /**
   * Settle onto two fixed gymnastics contacts and retain them.
   *
   * Stage the body close to the supported posture before entry. Choose two
   * overhead grips for `bar` or `rings`, two palm supports for `pommel`, or
   * two planted feet along the top of a `beam`. For still rings, stage each
   * ring's grip at its settled position. For pommel support, stage the legs
   * clear of the horse.
   *
   * Both contacts start at `supported`, the decisive instant, and remain at
   * `held`, the end. Terminal cuts preserve the grips on bar or rings, or the
   * stance foot on beam. Pommel support must finish before a successive act.
   * The two durations are fixed scene cues, independent of skill and seed.
   *
   * @see https://members.loria.fr/kbouyarmane/RSJ_2010.pdf
   * @param context The occurrence, with the apparatus sites and hold clock.
   * @returns The prepared supported motion.
   * @throws {Error} `parameter` on `approach` or `hold`
   *   at zero or below, `parameter` on a hold target on the performer, or
   *   `reach` on `stances` when the contacts cannot be reached together.
   * @mechanics delegated
   */
  export function hold(
    context: IAutoMovieMotionHumanActionContext<IHold>,
  ): ReturnType<typeof apparatusHold> {
    return apparatusHold(context);
  }

  /**
   * Swing beneath stationary horizontal grips and keep holding them.
   *
   * Enter hanging from the prescribed high bar or fixed trapeze bar, with the
   * body at the initial turning point. The swing holds the entry's shape
   * and emits `bottom1`, `bottom2` and so on for each crossing in the fixed
   * window. A terminal cut retains the grips.
   *
   * @see https://github.com/RobotLocomotion/drake/blob/a09e1934c7efe9350ce61edb978375f6c9386862/examples/pendulum/pendulum_plant.cc#L48-L63
   * @param context The occurrence with its entered grips and displayed window.
   * @returns The prepared swing or the findings for its entry, clock or grips.
   * @mechanics delegated
   */
  export function swing(
    context: IAutoMovieMotionHumanActionContext<ISwing>,
  ): ReturnType<typeof apparatusSwing> {
    return apparatusSwing(context);
  }

  /**
   * Bounce on a movable trampoline bed and settle on it.
   *
   * Enter with both feet at the rest height. Size the authored window with
   * {@link AutoMovieMotionHumanFlight.bounced}. Its end is the decisive
   * `relax` cue, when the final support is available to the next act.
   *
   * @param context The occurrence, trampoline and authored bounce window.
   * @returns The prepared bounce and moving support.
   * @throws {Error} For invalid spring parameters,
   *   incompatible bed geometry, missing entry support, or a short window.
   * @mechanics delegated
   */
  export function trampolineBounce(
    context: IAutoMovieMotionHumanActionContext<ITrampolineBounce>,
  ): ReturnType<typeof prepareAuthoredTrampolineBounce> {
    return prepareAuthoredTrampolineBounce(context);
  }

  /**
   * Swing from both entered rope grips, let go and land.
   *
   * Use {@link AutoMovieMotionHumanFlight.swung} to author `release` and
   * size the action window. `release` is decisive. `relax` opens the cut
   * after the feet are settled on the landing.
   *
   * @param context The occurrence, entered rope, landing and authored clock.
   * @returns The prepared swing, release and planted landing.
   * @throws {Error} For incompatible entry grips or
   *   landing, or an invalid release or settlement clock.
   * @mechanics delegated
   */
  export function ropeSwing(
    context: IAutoMovieMotionHumanActionContext<IRopeSwing>,
  ): ReturnType<typeof apparatusRopeSwing> {
    return apparatusRopeSwing(context);
  }

  /**
   * Traverse a fixed rope or bar from a single entered grip.
   *
   * Enter hanging with the other hand free. Each transfer publishes the
   * outgoing release and incoming grasp on the same cue. `settle` marks the
   * last transfer. The final hand keeps its grip into the next traverse.
   *
   * @param context The hanging entry, named holds and authored clock.
   * @returns The prepared course with alternating grips, ending hanging.
   * @throws {Error} For an incompatible entry, a moving
   *   hold, an unreachable transfer, or seconds shorter than the course.
   * @see https://github.com/samchon/automovie/issues/4394
   * @mechanics delegated
   */
  export function ropeTraverse(
    context: IAutoMovieMotionHumanActionContext<IRopeTraverse>,
  ): ReturnType<typeof apparatusRopeTraverse> {
    return apparatusRopeTraverse(context);
  }

  /**
   * Mount and cross a fixed level rope with alternating hand grips and foot hooks.
   *
   * Stage the performer standing at rest just beneath and facing across the
   * rope, with both feet on the ground and both hands free. Use a rigid fixed
   * prop with a level `bar` affordance of unit length scale that stays at rest
   * throughout the action. Give `along` in metres from the projection of the
   * entered root on the bar, along its signed +X axis. The destination must
   * pass the leading opening grip and lie within the bar.
   *
   * Set `entry: "hanging"` to continue at the preceding course's natural
   * end on the same bar, with both displayed hand grips and foot hooks still
   * in place. Measure `along` from the entered leading grip and keep the
   * direction of travel. The first phase advances the rear hand.
   *
   * When mounting, the performer takes both grips, leaves the ground and
   * hooks one foot at a time. One hand advances while the other hand and both
   * feet hold, then the feet advance separately. The performer's manner
   * varies the beat. All four contact windows remain open at the end, and
   * the next action enters in the displayed hanging pose.
   *
   * @param context The staged entry, fixed rope and requested travel.
   * @returns The prepared crawl and its contact windows, ending hanging.
   * @throws {Error} For an incompatible entry or hands
   *   already in use at a standing entry, a missing, moving or unsupported
   *   rope, a cut into the hanging continuation, travel outside the admitted
   *   span, or an unreachable support fit.
   * @mechanics delegated
   */
  export function monkeyTraverse(
    context: IAutoMovieMotionHumanActionContext<IMonkeyTraverse>,
  ): ReturnType<typeof apparatusMonkeyTraverse> {
    return apparatusMonkeyTraverse(context);
  }
}
