import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanIntercept,
} from "@automovie/interface";

import { prepareHumanPairedIntercept } from "../internal/action-preparation/prepareHumanPairedIntercept";
import { interceptGive } from "../internal/intercept/interceptGive";
import { interceptPrepareSingle } from "../internal/intercept/interceptPrepareSingle";
import { interceptTake } from "../internal/intercept/interceptTake";
import { interceptTakeGloved } from "../internal/intercept/interceptTakeGloved";
import {
  prepareHumanReachIntercept,
} from "../internal/reach-placement/prepareHumanReachIntercept";

/**
 * Meets a moving object with a hand, and absorbs its momentum after the
 * contact: a catch, a trap, a receive.
 *
 * Use `solve` to find where and when a hand can meet a thrown, kicked or struck
 * prop, then lay the act's phases so the contact falls on that second, close
 * the hand on the prop with `AutoMovieMotionHumanGrip.on` (`take`), and add
 * `give` after the contact. For a prop at rest, grip it directly; for a prop
 * handed over by another performer, use `AutoMovieMotionHumanCustody`.
 *
 * Invariants a change must keep: the flight is read once per solve, from the
 * prop reader's flight search (`flightApproach`), which leaves this action's
 * catching hands out of what the prop meets, since the plain `frame` would
 * show the ball deflected by the carrier's own hand; nothing is clamped, so a
 * meeting outside the reach or the aimed time is refused; and the earliest
 * meeting is bracketed on a fixed grid and closed by bisection on the
 * yes-or-no condition, so it never depends on a seed.
 */
export namespace AutoMovieMotionHumanIntercept {
  /**
   * Receive a ball into a worn glove's declared pocket over a prepared base.
   * The pocket follows the fitted arm at contact and the captured ball stays
   * with that hand through the give. Play with a catching reservation for
   * the named ball and hand.
   *
   * @param context The acting performer and its prepared support beneath.
   * @param props The act's clock, launch anchor, worn glove and catching hand.
   * @returns The arm, receiving events and captured hold. If the glove or its
   *   pocket is unavailable, the ball misses the fitted reach or the give
   *   cannot finish, the result carries the findings and any usable part.
   */
  export function takeGloved<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanIntercept.IGloved<Instant>,
  ): ReturnType<typeof interceptTakeGloved<Instant>> {
    return interceptTakeGloved(context, props);
  }

  /**
   * Where and when a hand meets a moving prop: the earliest second in the
   * window at which the prop's flight comes within the hand's reach in time, or
   * a second the law pins.
   *
   * A hand can meet the prop at a second when two things hold. First, the palm
   * reaches the prop's near surface with the elbow still bent at least the
   * defaults' `reach.margin` (30 degrees, Morrey et al. 1981), measured by
   * `AutoMovieMotionHumanReach.measure`, so the arm has room left to give.
   * Second, the aimed movement over the palm's travel from where it is at the
   * action's start fits in the seconds since the start, timed by Fitts's law
   * (Fitts 1954, in MacKenzie's Shannon form) at the performer's skill
   * (`AutoMovieMotionHumanVariation.accuracy`).
   *
   * The flight is the launch record of the prop that the throwing action named
   * by `anchor` publishes. It is read with this action's catching hands left
   * out of what the prop meets (the law's `catches`). The earliest meeting is
   * bracketed on a 1/240 s grid and closed by bisection to a microsecond. With
   * `at`, the meeting is that second or a refusal, never a nearby one. Of
   * several hands, the earliest wins, then the one with the most room to
   * spare. A prepared base supplies the shoulder at each candidate second.
   * Approach travel is relative to the receiver's carried root frame.
   *
   * The result's `reach` and `width` are an aimed approach's distance and
   * target width (`IAutoMovieMotionHumanPhasesAimed`), and its `velocity` the
   * prop's at the meeting, which `give` absorbs. Its `defaults` and
   * `variations` are the values the solve read; `give` reports them.
   *
   * Variation: skill changes the aimed time, so a novice meets a fast ball
   * later along its path, or misses a meeting an expert makes. The seed changes
   * nothing, and a refusal never depends on it.
   *
   * Use it for a thrown, kicked or struck prop: it finds the meeting and
   * nothing else. The closure on the prop is `AutoMovieMotionHumanGrip.on` with
   * `take`, its `at` on this meeting's second. For a prop at rest, grip it
   * directly; for a prop handed over, use
   * `AutoMovieMotionHumanCustody.receive`.
   *
   * @param context The occurrence's context.
   * @param props The prop, the throwing action's anchor, the hands allowed
   *   (both when absent), the window in seconds since the action's start and
   *   the pinned second.
   * @returns The meeting or the findings that prevented it. An `affordance`
   *   finding on `prop` names an absent, fixed, worn or self-moving prop,
   *   or one whose reader tracks no flights. To resolve it,
   *   intercept a thrown, kicked or struck prop in a performance that places
   *   its launches. `participant` (axis `anchor`) when the anchored action
   *   publishes no single launch of the prop: name the action that releases it.
   *   `reach` (axis `from`) when the launch carries the prop at no second of
   *   the window, or its path never comes within reach in time, with `feasible`
   *   the seconds at which a hand could meet it: widen the window to those
   *   seconds or stand on the prop's path. `reach` (axis `at`) when the pinned
   *   second is off the flight, or the prop then lies beyond every allowed
   *   hand's reach or too far to reach by then, with `feasible` as before: pin
   *   a second the reach can make, or stand closer. When `reachAxis` is
   *   `partner`, a pinned geometric miss names that axis and the launch anchor.
   */
  export function solve(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanIntercept.ISolve,
  ): ReturnType<typeof prepareHumanReachIntercept> {
    return prepareHumanReachIntercept(context, props);
  }

  /**
   * The hands carried along the incoming velocity after the contact and back,
   * absorbing the prop's momentum: the "give" of a catch.
   *
   * From the meeting second each named hand's goal moves by the exact response
   * of a damped harmonic oscillator released from rest with the prop's velocity
   * (`AutoMovieEngineMotionOscillator`; Franklin, Powell and Workman 1998, ch.
   * 6), at the defaults `give.frequency` and `give.damping`. The starting rate
   * is the prop's speed, lowered so the farthest excursion stays within
   * `give.depth`, so a slow ball gives less. The arm is fitted at the meeting,
   * at its turn and where it has settled to 2 % (Ogata 2010, §5-3), those within
   * the window, with its elbow on the natural pole (Kim, Li, Milutinović and
   * Rosen 2012). The position curve adds keys only where needed to follow the
   * displaced goal in its holding frame within film refinement. The held prop
   * travels with the hand through its custody. The weight falls to zero by
   * `until`, over the response's 2 % settling time or over the whole window
   * when that is shorter.
   *
   * The part is one limb track on each named hand's arm over the goal a grip
   * or a reach beneath holds for it at the meeting (`context.beneath`, bound by
   * `AutoMovieMotionHumanAuthoring.over`), reading the same live input that
   * goal is held in. It emits `secured` where the excursion turns back, the
   * moment the prop's momentum is spent. It reports the three give defaults it
   * read, and the meeting's own defaults and skill ranges. Skill and seed
   * change nothing in the give itself.
   *
   * Use it after a catch or trap closed by `AutoMovieMotionHumanGrip.on`
   * (`take`) or a reach that placed the hand at the meeting, bound beneath it
   * with `AutoMovieMotionHumanAuthoring.over`. A bat or racket that strikes the
   * ball away gives nothing: use `AutoMovieMotionHumanReach.strike`.
   *
   * @param context The occurrence's context, over the parts that place the
   *   hands at the meeting.
   * @param props The phases, the hands, the meeting `solve` returned and the
   *   instant the give ends (the action's end when absent).
   * @returns The part or its preparation findings. `parameter` (axis `until`) when the
   *   give would end at or before the meeting: end it at an instant after the
   *   contact. `parameter` (axis `sides[i]`) when no part beneath holds that
   *   hand's goal at the meeting: give only with the hands a grip or a reach
   *   beneath places at the contact. Both refusals depend on the act's
   *   instants and goals alone, never on the seed. A key the arm cannot take
   *   refuses with the limb fit's kind, its axis under `keys[i]`.
   */
  export function give<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanIntercept.IGive<Instant>,
  ): ReturnType<typeof interceptGive<Instant>> {
    return interceptGive<Instant>(context, props);
  }

  /**
   * Take a spherical sporting ball out of flight with one hand.
   *
   * Use it after `solve`, with `time` on its second. On a playing, declare
   * the ball and the receiving hand in `catching` to reserve them in flight.
   *
   * The hand opens on the way to the ball's authored `grip`, closes at
   * `time`, then gives along the incoming velocity as `give` does. Later
   * stages move the ball in the same grip. Use `AutoMovieMotionHumanGrip.on`
   * for a ball at rest and `AutoMovieMotionHumanCustody.receive` for a handover.
   *
   * The hold starts at `caught`, carries the fitted fingers, and names the
   * original launch read at closure. Performance checks its final displayed
   * world frame and the receiving hand. `secured` marks the turn of the give.
   * The grip, meeting and give report their defaults and variation reads.
   *
   * Skill sets the aimed approach in `solve` and the aperture margin in
   * `Grip.on`. The fitted closure stays on the meeting.
   *
   * Modeled on MoveIt `AttachedBody`
   * (`moveit_core/robot_state/src/attached_body.cpp` at
   * 5399d2990c1836fbb4ec9b77d08b9d6cb10b3a4b).
   *
   * @param context The occurrence's context.
   * @param props The prop, the hand, the meeting and the instants.
   * @returns The part, or an admitted grip with findings if the give fails.
   *   `parameter` on `at` for a second
   *   different from the meeting, on `start` or `until` for an empty approach
   *   or give, on `sides` for a missing or repeated hand, and on
   *   `stages[i].start` for a held stage at or before closure. `channel` on
   *   `sides[i]` for a hand already holding a prop. `affordance` on `prop` for
   *   a ball without a single-hand spherical grip or a requested two-hand
   *   reception. `reach` on `prop` if the flight, meeting and grip frame
   *   disagree at closure. Includes the refusals of `Grip.on` and `give`.
   */
  export function take<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanIntercept.ITake<Instant>,
  ): ReturnType<typeof interceptTake<Instant>> {
    return interceptTake<Instant>(context, props);
  }

  /**
   * Receive an anchored launch with one hand at an authored flight second.
   *
   * Place the approach and catch relative to the original release and keep
   * the entered or carried base. Refuse a release removed by a cut, a catch
   * before the anticipation can begin, and a flight the hand cannot take.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The anchor identifies the one launch carrying the ball.
   * @evidence contracts/development/implementation.md#principled-implementation The clock places the anticipated contact relative to the original film release.
   * @evidence contracts/development/implementation.md#efficient-algorithms One prepared interception and take part supplies the resulting tracks.
   */
  export function prepareSingle(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanIntercept.ISingle,
  ): ReturnType<typeof interceptPrepareSingle> {
    return interceptPrepareSingle(context, props);
  }

  /**
   * Prepare a two-palm reception at an exact second on a launched sphere's flight.
   *
   * The original launch must still own the ball when the palms meet it. The
   * palms face the incoming path, give with the ball for 0.15 s at neutral
   * tempo and carry it to the chest. Both holds carry the same launch receipt.
   * When a carrier is present its base continues beneath the receiving arms.
   * Otherwise the receiver enters standing with both feet planted.
   *
   * Compose the returned `phases`, `base` and `part` with
   * `AutoMovieMotionHumanAuthoring.prepare`. On a playing, reserve both hands
   * for the ball in `catching` so they do not deflect its incoming flight.
   *
   * @param context The receiver's entry, placement and flight readers.
   * @param props The launch's action anchor and ball, and seconds after release.
   * @returns The fitted receiving part, its clock and the base beneath it,
   *   or findings for a base or hand that cannot receive,
   *   an absent or ambiguous launch, a ball without spherical flight, or a
   *   meeting that exceeds reach or falls too early to prepare.
   * @see https://github.com/samchon/automovie/issues/4464
   */
  export function preparePaired(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanIntercept.IPaired,
  ): ReturnType<typeof prepareHumanPairedIntercept> {
    return prepareHumanPairedIntercept(context, props);
  }
}
