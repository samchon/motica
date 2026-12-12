import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import {
  prepareHumanGuardStep,
} from "../internal/guard-footwork/prepareHumanGuardStep";
import {
  readHumanGuardAdvance,
} from "../internal/guard-footwork/readHumanGuardAdvance";
import { prepareHumanGuardHold } from "../internal/guard-pose/prepareHumanGuardHold";
import { prepareHumanGuardTake } from "../internal/guard-pose/prepareHumanGuardTake";
import {
  readHumanGuardDeliverySecond,
} from "../internal/guard-pose/readHumanGuardDeliverySecond";
import { readHumanGuardStance } from "../internal/guard-pose/readHumanGuardStance";
import { readHumanGuardYaw } from "../internal/guard-pose/readHumanGuardYaw";
import {
  readVirtualHumanGuardContact,
} from "../internal/guard-pose/readVirtualHumanGuardContact";

/**
 * A fighter's guard: the fighting stance taken and read, and the gloves held
 * at the guard. Both fists stand at their ear's height, a short distance
 * ahead of the jaw, the rear one outside its ear and the lead one before its
 * own shoulder (the boxing, MMA and Muay Thai guards); a boxing guard carries
 * them nearer, between jaw and ear height.
 *
 * The glove places are read on the body's own face and arms, so they scale
 * with any stature.
 */
export namespace AutoMovieMotionHumanGuard {
  /**
   * Prepare a step phrase in the entry's guard stance, including the held
   * guard and the exchange of support between the near and far feet.
   *
   * The step geometry follows the stance line, as in the IBA coaching manual,
   * pp. 36 to 39. The default length and period are read once. In a turn
   * without travel, the lead foot pivots unless the phrase changes its lead.
   *
   * @param context The occurrence and the authored steps.
   * @returns The entry, clock and prepared parts. A failed guard retains
   *   the admitted step. A rejected step has no phrase.
   */
  export function prepareStep(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStep.IParams>,
  ): ReturnType<typeof prepareHumanGuardStep> {
    return prepareHumanGuardStep(context);
  }

  /**
   * The fighting stance taken from whatever the performer stands in and
   * held: each foot steps to its stance place in turn, the rear first so the
   * lead foot stays a support (a foot the entry leaves in the air first), the
   * root sinks over the stance's middle until both knees flex 32 degrees and
   * turns the lead shoulder 30 degrees forward of the line, the chin tucks 12
   * degrees and the head turns back to the line; then, held, the root bounces
   * a third of its sink twice a second.
   *
   * Use it to set a fighter in a stance before an exchange (a guard, an on
   * guard, a squared-up stage fight); the gloves are `hold`'s. The stance is
   * 1.2 shoulder widths long with each foot on its hip's track, the lead toe
   * 15 degrees toward the body's turn and the rear toe 45 degrees out (IBA
   * coaching manual pp. 34 to 39). A foot within 1 cm of its place stays
   * planted. The line faces `facing` when given, read at `from`; else a
   * staggered entry keeps its line from the rear foot to the lead, and a
   * square one faces its heading.
   *
   * The stance is keyed on the body the action is entered with. The root
   * moves from the entry to the stance's middle, sunk and turned, on the
   * minimum-jerk curve over `[from, to]` (Flash and Hogan 1985), with the
   * neck and the head; held, it is keyed at each top and bottom of the
   * bounce, a quarter of its period apart, each at rest. A swinging foot
   * keeps `step.clearance` at its sole's highest point above its ground path.
   * Its knee keeps the prepared ankle rotation as the root turns and sinks.
   *
   * Result: a root track, added neck and head joint tracks and each moving
   * leg's limb track, from `from` to `until`; each moving foot's plants
   * before it lifts and after it lands. It reads `step.clearance`.
   *
   * Refusals: `parameter` when `to` does not come after `from`, or `until`
   * before `to` (axis `to` or `until`), or when the swing cannot be refined
   * to the film bounds within its window (axis `to`).
   *
   * Variation: none; the body's measures decide the stance. The bounce's
   * height and rate are provisional (missing: a measured bounce).
   *
   * Source: the stance's length and foot angles of the IBA coaching manual,
   * pp. 34 to 39.
   *
   * @param context The occurrence's context, whose entry stands the feet.
   * @param props The phases, the window, the lead, the facing and the bounce.
   * @returns The stance or the fitted prefix and the findings that stopped it.
   */
  export function take<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGuard.ITake<Instant>,
  ): ReturnType<typeof prepareHumanGuardTake<Instant>> {
    return prepareHumanGuardTake(context, props);
  }

  /**
   * Both gloves, or the named ones, at the guard over a window.
   *
   * Use it for every striking act's non-striking hand and for footwork and
   * stances that keep the guard; a striking hand leaves the guard with
   * `AutoMovieMotionHumanReach.strike` or `AutoMovieMotionHumanWeapon.strike`
   * outside the window it holds here.
   *
   * The fist continues the forearm, with the elbow below and ahead of the
   * shoulder. Bind the stance or step with `AutoMovieMotionHumanAuthoring.over`.
   * When `ready` is supplied, the gloves move from the displayed entry over
   * the forming part of the window.
   * Fit the entered guard once on a steady body. Fit at the authored head and
   * trunk keys when their shape changes. The hand's prepared track follows
   * the displayed head between keys.
   *
   * Result: a limb track per held arm, from the opening to the closing
   * instant. No event, no defaults.
   *
   * Refusals: `parameter` when the window does not close after it opens (axis
   * `to`), or when `sides` names no arm (axis `sides`); a place the arm
   * cannot take refuses with the limb fit's kind, its axis under `keys[i]`.
   *
   * Variation: none; the body's face and arms decide the places.
   *
   * Source: the boxing, MMA and Muay Thai guards of coaching texts, placed so
   * staged punches and kicks between two guards meet the gloves where a real
   * guard is struck.
   *
   * @param context The occurrence's context, whose entry feet decide the
   *   default lead.
   * @param props The phases, the window, the lead, the style and the arms.
   * @returns One limb track per held arm, or the timing or fitting findings.
   */
  export function hold<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGuard.IHold<Instant>,
  ): ReturnType<typeof prepareHumanGuardHold<Instant>> {
    return prepareHumanGuardHold<Instant>(context, props);
  }

  /**
   * The fighting stance the performer stands in at the entry: its lead, its
   * line from the rear ankle to the lead's, and its length.
   *
   * Use it to orient footwork and strikes on the stance actually stood in,
   * so any stature and any stance width read their own. The lead is the foot
   * that stands farther along the entry's heading; a square stance (the feet
   * within 2 cm of level across the heading) leads with the left, and its
   * line is the heading's forward. Only feet that bear stand the stance: with
   * one foot planted and the other lifted (a chambered kick), the lifted foot
   * leads, the line is the heading's forward and the length is 0.
   *
   * Refusals: none. Skill and seed change nothing here.
   *
   * Source: the lead and the line of a fighting stance as the IBA coaching
   * manual, pp. 34 to 39, sets them.
   *
   * @param context The occurrence's context, whose entry stands the feet.
   * @returns The stance.
   */
  export function stance(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanGuard.IStance {
    return readHumanGuardStance(context);
  }

  /**
   * Convert a turn authored for the right side to the stance's active side.
   *
   *   Complete revolutions stay unwrapped so a pivot can display the full
   *   turn.
   *
   * @param degrees The turn authored for the right side.
   * @param side The stance's active side.
   * @param turns Complete revolutions kept on the turn, if any.
   * @returns The turn for the active side, degrees.
   */
  export function yaw(degrees: number, side: AutoMovieHumanSide, turns: number | undefined = undefined): number {
    return readHumanGuardYaw(degrees, side, turns);
  }

  /**
   * Read where a virtual opponent stands for a strike thrown at nobody: on
   * the stance's line, at the shadow target's line height (the thigh's
   * middle, the chest, the chin; `middle` when absent) and at its `range`, or
   * at the striking limb's own range: where nine tenths of the arm from the
   * shoulder, or of the leg from the hip, meets that height, plus half the
   * shoulders' or hips' width the strike turns forward.
   *
   * Use it as the target of a shadow strike, with the outcome `extend`. For
   * an opponent in the scene use `AutoMovieMotionHumanFrame.of`. No refusal.
   * Skill and seed change nothing here.
   *
   * Source: the punching range of the IBA coaching manual, pp. 42 to 45; the
   * share is provisional.
   *
   * @param context The occurrence's context, whose entry stands the feet.
   * @param props The shadow target and the striking limb; the middle line
   *   and the arm when absent.
   * @returns The place, as a frame target.
   */
  export function opponent(
    context: IAutoMovieMotionHumanActionContext,
    props?: IAutoMovieMotionHumanGuard.IOpponent,
  ): IAutoMovieMotionFrameTarget {
    return readVirtualHumanGuardContact(context, props);
  }

  /**
   * Read how long a hand strike takes from its launch to its contact. After
   * another strike of its family it is the interval between the two contacts
   * less the time passed since the first, never under `least`. Otherwise it is
   * the lone strike's time scaled by this hand's way to the target over the rear
   * hand's, so a jab is faster than a cross.
   *
   * Use it to lay a strike's phases. No refusal.
   *
   * Skill and seed read the ranges given
   * (`AutoMovieMotionHumanVariation.quantity`).
   *
   * Source: Piorkowski et al. 2011 for the intervals' form; scaling by the way
   * is the repository's own.
   *
   * @param context The occurrence's context, whose entry names the strike
   *   before this one.
   * @param props The hand, the target, the ranges and the least time.
   * @returns Seconds or findings from the measured target.
   */
  export function delivery(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGuard.IDelivery,
  ): ReturnType<typeof readHumanGuardDeliverySecond> {
    return readHumanGuardDeliverySecond(context, props);
  }

  /**
   * Read how far the stance steps for a striking limb to meet its target as
   * `AutoMovieMotionHumanWeapon.strike` lays it, the striking surface on the
   * target: along the floor toward it, the least level travel that brings the
   * end joint that goal lays within the limb's reach (bent by a stated
   * flexion), or that sets an elbow or a knee exactly its upper segment from
   * its root, closing on a far target and backing off a near one. A hand or a
   * foot that reaches already travels nothing. Where no level travel sets the
   * limb (a target above or below its reach), the travel is the nearest level
   * approach, and the strike refuses what is left. At most the stance's length
   * either way.
   *
   * Use it as the travel of `AutoMovieMotionHumanStep.shuffle`, which lands a
   * foot the entry left in the air even for no travel. Skill and
   * seed change nothing here.
   *
   * Source: the stepping jab of the IBA coaching manual, pp. 36 to 39.
   *
   * @param context The occurrence's context, whose entry stands the feet.
   * @param props The hand, its surface and the target.
   * @returns Level travel in metres or findings from the measured target.
   */
  export function advance(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGuard.IAdvance,
  ): ReturnType<typeof readHumanGuardAdvance> {
    return readHumanGuardAdvance(context, props);
  }
}
