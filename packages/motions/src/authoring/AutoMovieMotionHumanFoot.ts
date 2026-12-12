import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { HUMAN_FOOT_BEARING } from "../internal/foot-support/HUMAN_FOOT_BEARING";
import { prepareHumanFootSockets } from "../internal/foot-support/prepareHumanFootSockets";
import { footAttitude } from "../internal/foot/footAttitude";
import { footBounce } from "../internal/foot/footBounce";
import { footBounceDuration } from "../internal/foot/footBounceDuration";
import { footEntryContact } from "../internal/foot/footEntryContact";
import { footKeep } from "../internal/foot/footKeep";
import { footPattern } from "../internal/foot/footPattern";
import { footPivot } from "../internal/foot/footPivot";
import { footPlant } from "../internal/foot/footPlant";
import { footPrepareSockets } from "../internal/foot/footPrepareSockets";
import { footRock } from "../internal/foot/footRock";
import { footSlide } from "../internal/foot/footSlide";
import { prepareHumanFootPedal } from "../internal/prepared-tracks/prepareHumanFootPedal";

/**
 * Places a foot: planted on a surface bearing on a point, rocked about its
 * ball or heel (the forefoot and heel rockers, Perry and Burnfield), or turned
 * about the vertical through its ball or heel. Each is a leg track whose foot
 * the leg closes on after the trunk's tracks, so a lean, a look or a balance
 * shift never drags it.
 *
 * Use Foot for a foot that holds or turns in place while the rest of the body
 * acts. To move the feet somewhere, use `AutoMovieMotionHumanStep` or
 * `AutoMovieMotionHumanBase.travel`, which plant their own feet.
 */
export namespace AutoMovieMotionHumanFoot {
  /** Maximum clearance above the lowest sole point for bearing, in metres. */
  export const BEARING: number = HUMAN_FOOT_BEARING;

  /**
   * Prepare a repeated floor pattern at the displayed entry foot positions.
   *
   * Each footprint retains its foot's entry rotation. Its translation is in
   * the body's heading, in shoulder widths, and its clearance scales with
   * stature. The returned targets are fixed at preparation.
   */
  export function pattern<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFoot.IPattern<Instant>,
  ): Pick<IAutoMovieMotionHumanBase.IFootwork<Instant>, "steps" | "lift"> {
    return footPattern<Instant>(context, props);
  }

  /** Keep a support at the displayed entry sole or ball with a vertical normal. */
  export function entryContact<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    side: AutoMovieHumanSide,
    point?: "ball",
  ): IAutoMovieMotionHumanBase.ISupportContact<Instant> {
    return footEntryContact<Instant>(context, side, point);
  }

  /** Measure the seconds for a positive whole `count` at `rate` beats per second, or return a finding. */
  export function bounceDuration({
    count,
    rate,
  }: Pick<IAutoMovieMotionHumanFoot.IBounceByCount, "count"> & Pick<IAutoMovieMotionHumanFoot.IBounce, "rate">): ReturnType<typeof footBounceDuration> {
    return footBounceDuration(count, rate);
  }

  /**
   * Bounce a seated foot's heel about its planted ball.
   *
   * Give `rate` and `lift` to raise the heel by that many metres at each
   * complete beat, holding rest through any remaining partial beat. Give
   * `count` and `angle` to fill `start` to `end` with exactly that many beats
   * at the specified peak rocker in degrees. A counted part marks its first
   * `heelPeak` and final `heelDown`. Both forms keep the ball on the support
   * through the window and return the toes to their entry flexion.
   *
   * @param context The occurrence's context.
   * @param props The phases, foot, window and requested heel beats.
   * @returns The rocking leg, toe track and ball plant, or a finding.
   *   `base` on `base` without a seated
   *   entry and a planted foot, `parameter` on `to` for a reversed or empty
   *   window, `parameter` on `rate` unless a positive beat fits, `parameter`
   *   on `count` unless it is a positive whole number, or `reach` on `lift`
   *   or `angle` when the leg and foot cannot realize the requested rocker.
   */
  export function bounce<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props:
      | IAutoMovieMotionHumanFoot.IBounce<Instant>
      | IAutoMovieMotionHumanFoot.IBounceByCount<Instant>,
  ): ReturnType<typeof footBounce<Instant>> {
    return footBounce<Instant>(context, props);
  }

  /**
   * Transfer to, press and release a pedal, with a fixed heel or ankle during the stroke.
   *
   * Enter with the ball on a fixed prop's released plate, or give `staging`
   * to leave and return to an entry ground plant. The ball slides on
   * the plate as the foot pitches. Drive the plate's own translation or the
   * independent hinge or slider that carries it. Keep the pelvis within leg
   * reach of the rocker throughout the action.
   *
   * Each press reaches its travel at `start` and begins releasing at `end`.
   * Supply `attack` and `released` to time the minimum-jerk ramps explicitly.
   * With neither boundary authored in a gap, the pedal rests halfway between
   * holds. `down1`, `up1`, and so on mark the holds; `attack1` and `released1`
   * mark authored ramp endpoints. Staging requires those outer ramp endpoints
   * and adds `pedalApproach` and `pedalReturn` at its ground boundaries.
   * Rocker contact is checked at the fitted keys and each moving span's midpoint.
   *
   * @param context The occurrence's context.
   * @param props The foot, the pedal, its articulation and the presses.
   * @returns The leg track, plate contact, articulation drive and events, or a finding.
   *   `affordance` on `target` or
   *   `articulation` for an incompatible plate or drive. `parameter` on
   *   `presses` for an empty sequence or `presses[i]` for an invalid hold or share.
   *   `reach` on `target` if the ball or pivot cannot hold contact. `parameter`
   *   or `reach` on `staging` for unusable transfer timing or geometry.
   */
  export function pedal<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFoot.IPedal<Instant>,
  ): ReturnType<typeof prepareHumanFootPedal<Instant>> {
    return prepareHumanFootPedal(context, props);
  }

  /**
   * Slide a planted foot on its support and hold it at the stop.
   *
   * Give `along` in metres in the root frame at `start`. It must run along
   * the support plane. The foot keeps its attitude in that frame, moves
   * minimum-jerk from rest to rest, and holds the stop from `end` onward.
   * The contact names the sole midpoint by default, or the ball or heel.
   * That point must already bear on the support. The audit reads a bearing
   * window during travel and a plant after.
   *
   * @param context The occurrence's context.
   * @param props The phases, foot, window, travel and contact part.
   * @returns The sliding leg and its contact windows, or a finding.
   *   `parameter` on `to` for an empty
   *   or reversed window, `parameter` on `along` for travel out of the
   *   support plane, `base` on `side` when the foot does not bear at the
   *   start, or `reach` on `along` when the leg cannot reach a slide key.
   */
  export function slide<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFoot.ISlide<Instant>,
  ): ReturnType<typeof footSlide<Instant>> {
    return footSlide<Instant>(context, props);
  }

  /**
   * Prepare reading where a foot's three sole sockets are on a posture: the heel, the
   * ball and the toe, heel first, each on the bone it rides, so the toe socket
   * of jointed toes moves with the toes.
   *
   * Use it to test where a foot stands, such as whether its sole lies on a
   * platform or how high its lowest point is. Inputs: `side`, the foot. Result:
   * world metres. No refusal; skill and seed change nothing here.
   *
   * Modeled on Unity `Animator.GetBoneTransform` for the foot's sole sockets.
   *
   * @param context The action's context.
   * @param props The foot.
   * @returns The reader, of a posture, the action's entry pose when absent: the
   *   heel, ball and toe sockets, world metres.
   */
  export function prepareSockets(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanFoot.ISocketsProps, "side">,
  ): (
    posture?: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieMotionHumanFoot.ISocket[] {
    return footPrepareSockets(context, props);
  }

  /**
   * Bind the heel, ball and toe sockets to their displayed bones.
   *
   * The reading preserves that order and places each socket on its own
   * bone, including a toe socket on a separate toe joint.
   * Supply all three socket bones. For demand-filtered FK, request each
   * socket's `bone` from `body.surfaces.sockets` in the resolved map.
   *
   * @param body The performer whose sole sockets will be placed.
   * @param side The foot to read.
   * @returns The reader from displayed bones to sole sockets in world metres.
   */
  export function prepareDisplayedSockets(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
  ): (bones: IAutoMovieResolvedBones) => IAutoMovieMotionHumanFoot.ISocket[] {
    return prepareHumanFootSockets(body, side);
  }

  /**
   * A foot rotation's heading, pitch and roll, degrees.
   *
   * The heading is read off the foot's lateral axis, which a pitch leaves
   * level, so it holds when the foot points past vertical; the pitch then
   * runs past ±90°. Use it to keep a placed foot's heading while changing its
   * pitch, or to compare two feet's pitches. No refusal; skill and seed change
   * nothing here.
   *
   * Modeled on Unity `Quaternion.eulerAngles`, read off the foot's lateral axis.
   *
   * @param rotation The foot's world rotation from rest.
   * @returns Its heading, pitch and roll, degrees.
   */
  export function attitude(rotation: IAutoMovieQuaternion): IAutoMovieMotionHumanFoot.IAttitude {
    return footAttitude(rotation);
  }

  /**
   * Puts a foot down on a surface and keeps it there over a window: bearing on
   * the ball, the heel, the toe or the whole sole, the sole laid along the
   * surface.
   *
   * Use it for a foot that holds a place while the body acts: a foot on a
   * ladder rung, a braced back foot, a foot on a kerb or a held pedal. To walk
   * somewhere, use `AutoMovieMotionHumanBase.travel` or
   * `AutoMovieMotionHumanStep.toward`; to raise the heel or toes of a planted
   * foot add `rock`; to turn it on the spot, `pivot`.
   *
   * The target's origin is where the bearing point lies and its +Y the
   * surface's outward normal; its heading (+Z) turns the foot. `point` is the
   * bearing socket, the middle of heel and ball (`sole`) when absent. A
   * `frozen` plant (the default) reads the target once at `from` and holds the
   * foot there in the world; a `live` plant holds it in the target's frame,
   * read at every second, for a moving deck, a pedal or a partner's thigh.
   * The leg is keyed at `from` and `to`, blends onto the site over the
   * phases' default opening ramp, holds fully between, and blends off by
   * `to`. The motion's contacts gain a `plant` of the foot over the window,
   * on the prop the target names or on the ground. `freedom` is carried by
   * the contact reader of the target's prop; the foot itself holds the whole
   * frame.
   *
   * Result: a leg track keyed at `from` and `to`, a live input for a `live`
   * plant, and the contact; no event and no default. Skill and seed change
   * nothing here: where a foot goes is the law's choice.
   *
   * Source: foot placement as a two-link leg solved to a surface point with
   * the sole aligned to the surface (Perry and Burnfield, Gait Analysis, 2nd
   * ed., the foot's rockers).
   *
   * @param context The occurrence's context.
   * @param props The phases, the foot, the surface, the bearing point and the window.
   * @returns The part, or `reach` on `target` when the hip at
   *   the act's entry lies farther from the planted ankle than the straight
   *   leg, with the leg's length feasible (fix: bring the target nearer or
   *   move the base first); `parameter` on `to` when the window does not run
   *   forward (fix: end it after `from`).
   */
  export function plant<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFoot.IPlant<Instant>,
  ): ReturnType<typeof footPlant<Instant>> {
    return footPlant<Instant>(context, props);
  }

  /**
   * Keeps a foot's existing floor plant until a named release.
   *
   * Use this when an action starts from its predecessor's displayed foot
   * pose, such as before take-off. The ankle and rotation stay fixed in world
   * space from `start` to `to`. The part reuses the entry's ground contact
   * and is empty when the foot enters unplanted or on a prop. Use `plant` to
   * establish a new contact or to follow a moving support.
   *
   * Result: a leg track keyed at `start` and `to`, on which the leg closes as
   * the body moves, and the entry's ground contact over the window; no event
   * and no default. Skill and seed leave the foot's placement fixed. The leg
   * is a two-link fit as in {@link plant}.
   *
   * @param context The occurrence's context.
   * @param props The phases, the foot and its release instant.
   * @returns The part and its inherited ground contact, or `parameter` on `to` if it does not
   *   follow `start`; choose a later release instant.
   */
  export function keep<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFoot.IKeep<Instant>,
  ): ReturnType<typeof footKeep<Instant>> {
    return footKeep<Instant>(context, props);
  }

  /**
   * Raises a planted foot's heel over its ball, or its toes over its heel, by
   * an angle and sets it flat again over a window, the other end staying where
   * it was on the floor.
   *
   * Use it for a rise onto the toes (a reach on tiptoe, the forefoot rocker of
   * a push-off held in place: `point: "ball"`) or a toe tap with the heel down
   * (`point: "heel"`). The foot must enter planted. To turn the foot on the
   * spot use `pivot`; to lift it off the floor, a step
   * (`AutoMovieMotionHumanStep`).
   *
   * `angle` is the rock at its peak, degrees, positive raising the free end.
   * The rock rises from the entry's pitch at `from` to `angle` at `peak` (the
   * window's middle when absent), holds it to `until` (`peak` when absent)
   * and is back at `to`, minimum-jerk on the rise and the fall
   * (`Phases.progress`): a rise onto the toes arriving with a reach, held
   * through its hold, names all four. The held socket keeps the floor point
   * it had at the entry, within the film's slip bound, and the foot keeps its
   * entry heading. A `pivot` of the same foot over the same window replaces
   * the rock there, so rock and turn one foot in turn.
   *
   * Result: a leg track keyed at `from`, `peak`, `until` and `to`, with pass
   * keys between where the turning foot needs them to hold its socket; no
   * event and no default. Skill and seed change nothing here.
   *
   * Source: the heel and forefoot rockers of stance (Perry and Burnfield,
   * Gait Analysis, 2nd ed.).
   *
   * @param context The occurrence's context.
   * @param props The phases, the foot, the fixed point, the angle and the window.
   * @returns The part or a `parameter` finding on `angle` beyond the
   *   ankle's plantar flexion (`ball`) or dorsiflexion (`heel`) range, with
   *   that range feasible (fix: ask for a smaller angle); `parameter` on
   *   `peak` or `until` when the four instants are out of order or the window
   *   does not run forward; `base` on `side` when the foot does not enter
   *   planted (fix: plant it first).
   */
  export function rock<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFoot.IRock<Instant>,
  ): ReturnType<typeof footRock<Instant>> {
    return footRock<Instant>(context, props);
  }

  /**
   * Turns a planted foot about its ball or heel and holds the turn to the
   * act's end, or undoes it by `back`. The chosen socket stays on the floor.
   *
   * Use it for the rear-foot pivot of a rear-hand punch or a throw, the
   * support foot of a round kick (turned on its ball with the heel raised,
   * `heel`, and returned, `back`), and a turn in place before a step. The
   * foot must enter planted. To raise the heel without a turn, use `rock`; to
   * step the foot to a new place, `AutoMovieMotionHumanStep`.
   *
   * `yaw` is the turn at `to` from the entry's heading, degrees about +Y,
   * positive turning the toes outward (away from the body's midline) for
   * either foot, so a left and a right pivot mirror each other. The turn grows
   * on the phases' minimum-jerk progress from `from` to `to` and holds after.
   * The socket keeps its floor point from the entry, within the film's slip
   * bound. The heel rises over the ball by `heel` degrees with the turn
   * (none when absent), and the foot otherwise keeps its entry pitch. With
   * `back`, the turn and the rise fall to the entry's attitude on the same
   * minimum-jerk progress from `to` to `back`. A `rock` of the same foot over
   * the same window replaces the pivot there.
   *
   * Result: a leg track from `from` to the act's end, keyed at `from`, `to`,
   * `back` and the end, with pass keys between where the turning foot needs them to
   * hold its socket; no event and no default. Skill and seed change nothing
   * here.
   *
   * Source: pivoting on the ball of the foot in striking footwork (IBA
   * coaching manual); spin turns on the ball in turning gait (Hase and Stein
   * 1999).
   *
   * @param context The occurrence's context.
   * @param props The phases, the foot, the point, the yaw and the window.
   * @returns The part, or `parameter` on `yaw` beyond the hip's
   *   external (outward) or internal (inward) rotation range, with that range
   *   feasible (fix: turn the pelvis with the foot, `Trunk.turn`, or ask for
   *   less); `parameter` on `heel` for a rise below 0, beyond the ankle's
   *   plantar flexion, or about the heel, with the feasible range (fix: ask
   *   for less, or pivot on the ball); `parameter` on `to` when the window,
   *   or the return to `back`, does not run forward (fix: end it after its
   *   start); `base` on `side` when the foot does not enter
   *   planted (fix: plant it first).
   */
  export function pivot<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFoot.IPivot<Instant>,
  ): ReturnType<typeof footPivot<Instant>> {
    return footPivot<Instant>(context, props);
  }
}
