import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { motionHumanBearingCouple } from "../internal/assisted-transitions/motionHumanBearingCouple";
import { bearingBear } from "../internal/bearing/bearingBear";
import { bearingCompress } from "../internal/bearing/bearingCompress";

/**
 * Supports that bear the body: a body part on a surface, a body borne on other
 * performers, and a chest yielding under another's hands.
 *
 * A new support bears before the support it replaces is released, so the body
 * is never left unsupported (motion laws, contacts.md "Windows and support
 * frames"). A support on an affordance claims its slot for its window, and a
 * body borne on others is solved once for the whole group, so every role's
 * law reads one record.
 */
export namespace AutoMovieMotionHumanBearing {
  /**
   * Yield the chest wall along its surface normal under a moving contact.
   *
   * Preparation binds the actor's chest site to its bone. Other references
   * calibrate the sternum's pressed plane at `start`. The track reads the
   * pressing frame live and clamps its penetration along the site's −Y
   * to `[0, depth]`. The phase influence fades the deformation.
   *
   * The compression reader uses the signed plane distance in three.js
   * `55ac1a2`, `src/math/Plane.js`, with the plane attached to the bone.
   *
   * @param context The occurrence's context.
   * @param props The phases, the chest site, the pressing contact, the depth
   *   and the window.
   * @returns One compression track and its `compress.limit` default use.
   * Refuse a depth outside the body's compression range or an unbound contact.
   */
  export function compress<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBearing.ICompress<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return bearingCompress<Instant>(context, props);
  }

  /**
   * Put a body part on a surface and let it carry weight there over a window:
   * the sitting bones on a chair or a partner's lap, the back against a wall, a
   * forearm on a table, a knee on the floor, a hand flat on a desk, a foot on a
   * step.
   *
   * Use it for any part that bears on something. A hand that closes round a
   * handle or a bar is a grip (`Grip`); a body carried by another person is
   * `couple`; a body carried by a moving seat or deck is
   * `AutoMovieMotionHumanBase.ride`.
   *
   * Inputs: `effector`, the bearing part (a hand, a foot, the pelvis, the back,
   * a knee, an elbow, a forearm, the head, or a point of a held prop such as a
   * cane's tip); `target`, the surface's frame, `+Y` out of it (an entity's
   * site claims that site); `phases`, the act's phases; `from`, the instant it
   * bears from; `to`, the instant it lets go (absent: it bears past the
   * action); `replaces`, the supports it takes over, released once it bears
   * (absent: none); `load`, the weight it bears (absent: none declared);
   * `shape`, a bearing hand's shape (absent: `flat`); `align`, how a bearing
   * hand meets the target (absent: `contact`, pressed into it; `frame`, at
   * the target's own frame with its attitude held); `exact`, a hand whose
   * contact point must meet the target without endpoint scatter.
   *
   * Result: a part. A hand or a foot is brought onto the surface by
   * `AutoMovieMotionHumanReach` (its limb's channels, defaults and any trunk
   * lean are that owner's), a pressed hand in its shape free to turn about its
   * own palm's normal on the surface, a hand aligned to the target's frame
   * held at it, and a sole held whole. A held prop's point is brought there by
   * the arm holding the prop, and its bearing is recorded on that hand. Any
   * other part writes no channel: the base or an earlier part must bring it
   * there. The part adds one contact window on the surface over the bearing
   * window, and, on an entity's site, a claim in the part's role (`seat`,
   * `back`, `knee`, `foot`, `grip`, or `lean` for an elbow, a forearm, the head
   * or a held prop's point). With `load`, the window declares the weight the
   * part bears as its `load`, a share of body weight: the named segments'
   * share of body mass times `share`, or, for `lean`, the head, arms and
   * trunk's share times the tangent of the trunk's lean at `from`.
   *
   * Refusals:
   *
   * - `base` (axis `replaces`): the bearing ends inside the action while it
   *   replaces every support the body entered on, leaving none; keep one, or
   *   let it bear past the action;
   * - `reach` (axis `target`): the hand or foot cannot reach the surface from the
   *   base; move the base closer;
   * - `affordance` (axis `target`): another holder occupies the site over the
   *   window; choose another site or time;
   * - `participant` (axis `effector.prop`): neither hand holds the prop whose
   *   point bears; take it into a hand first, or bear the hand itself;
   * - `parameter` (axis `effector`): a worn prop's point, whose wearing segment
   *   the entry does not record; bear that segment (the hand for a glove, the
   *   forearm for a strapped shield);
   * - `parameter` (axis `shape`, `align` or `exact`): a hand setting on
   *   another effector; bear a hand, or drop the setting.
   *
   * Variation: a hand's or foot's path varies with skill and seed as
   * `AutoMovieMotionHumanReach` varies it; the contact and claim do not.
   *
   * Source: the supports rule of the motion laws (a new support bears before
   * the one it replaces is released), and the occupancy ledger
   * (`AutoMovieEngineMotionSlot.prepareAdmit`); segment masses for `load` (Winter
   * 2009, Biomechanics and Motor Control of Human Movement, Table 4.1).
   *
   * @param context The occurrence's context.
   * @param props The body part, the surface, the window, the supports it
   *   replaces and the load.
   * @returns The bearing part, or reach findings with any motion the limb
   *   completed before the bearing was declined.
   */
  export function bear<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBearing.IBear<Instant>,
  ): ReturnType<typeof bearingBear<Instant>> {
    return bearingBear<Instant>(context, props);
  }

  /**
   * One role of a body borne on others: a person carried on the back, in the
   * arms or over a shoulder, dragged, walked between two helpers, or seated on
   * two bearers' clasped hands. Every role's law calls it with its own role and
   * the same key.
   *
   * Use it whenever a performer's weight rests on other performers. A body on a
   * moving seat or deck is `AutoMovieMotionHumanBase.ride`; a part bearing on a
   * surface is `bear`. Getting the body up onto its bearer and down again is
   * part of this command: name `reach` and `back`.
   *
   * Inputs: `role`, the role this law performs; `partners`, each role's
   * performer (a `second` helper only for a body walked between two); `key`,
   * the borne body's key on the first bearer (where it rests, its turn, tip and
   * legs, the bearer's holds and their nearer fallbacks, the clinging hands, a
   * drag's floor contact, a lift's rise; a hold grips a borne region, the other
   * bearer's wrist or the bearer's own other wrist for a hand seat, the last
   * two optionally under a borne region they close beneath); `secondKey`, its
   * key on the second helper; `extra`, kilograms the borne person carries
   * besides their body (absent: none); `phases`, the act's phases; `from` and
   * `to`, the instants the body rests on its bearers; `reach` and `back`, the
   * instants a bearer's hands leave for their holds and are back at rest, and
   * the borne body's lift begins and its set-down ends (absent: `from` and
   * `to`, no lift or set-down); `down`, how the body is set down, on its feet
   * or lying on a side (absent: on its feet).
   *
   * The group is solved once, as a pure function of the bodies and the keys:
   * the borne key pose placed with its resting region on the bearer's region
   * and turned so its held regions come nearest the bearer's hands; its legs
   * and a lone bearer's stance (trunk inclination and knee lowering) changed
   * least so every hold lies within its arm, a described grip giving way to a
   * nearer one only where it is out of reach; then each contact's share of the
   * borne weight, the least-norm vertical reactions that put the borne centre
   * of mass over the supports with none of them a pull. A hand locked under a
   * borne region (a grip's `at`) is one of those supports, that region resting
   * on its palm. A key that names no resting region is a hand seat: the body
   * rests on its locked hands alone and touches neither bearer's trunk, as the
   * MD0001 seats carry it on the bearers' arms. Nothing is fitted then: both
   * bearers stand upright, each locked palm at the hands' carrying reach before
   * its bearer (the upper arm hanging and the forearm raised by the
   * `carry.elbow` default, which the part reports), and the key pose is moved
   * so the regions the locks carry lie on those palms in the least squares, the
   * second bearer standing turned to its key's heading with its palms under its
   * locks. The record is kept by the performance's meeting, so whichever role
   * plans first, every role reads it.
   *
   * Result: a part. The borne part writes the whole body in three spans. The
   * lift, `[reach, from]`, settles the body from its entry posture onto the
   * ride (`AutoMovieMotionHumanBase.settle` in the first bearer's resting bone,
   * read live) through one via point the `lift.height` default above where it
   * will ride, so it goes over the bearer, never through; the part reports that
   * default. The ride, `[from, to]`, keeps the body on the first bearer's
   * resting bone at the key offset, read live at every second, so it cannot lag
   * a turning bearer; its contact windows carry each contact's load share on
   * its bearer or the floor. The set-down, `[to, back]`, settles the body from
   * the ride into its own entry posture, standing on the floor straight below
   * where it rode, in the first bearer's root frame and with no via point; the
   * ride's movement fades out as the stand fades in. With `down` lying, the
   * set-down lays the body at rest on the floor along the heading it rode, its
   * root a half chest depth up on its back or front and a half shoulder width
   * up on a side, through one via point that brings the hips to the floor's
   * height at mid-window while the trunk is still half upright, so the body
   * slides down the bearer's thigh and the head reaches the floor last, and the
   * part ends the act lying (`ends: { kind: "lying" }`), so the next action
   * enters from the floor. With `reach` or `back` absent, that span is left out and the body only rides. A
   * bearer's part lays each holding palm on its held region in that bone's
   * frame from `reach` to `back`, shapes the hand as the hold asks, and adds
   * the palm's grip window. A hand clasped on the other bearer, or on its own
   * other wrist, closes palm up beneath the borne region the grip names, where
   * the key places it, so both bearers' hands meet there; without one it holds
   * the region where it lies with its bearer standing. Either way the place is
   * fixed in the frames both bearers keep, so neither reads the other live.
   * Each clasp adds a grip window on the other bearer over the hold, so both
   * bearers declare it from their sides, and an own grip a window on the
   * bearer's other arm: the two-hand seat (US Army MD0001 §2-21: "Each bearer
   * passes one arm under the casualty's back and the other arm under the
   * casualty's thigh … grasp each other's wrists securely") and the four-hand
   * seat (§2-22: "Each bearer grasps his own left wrist with his right hand and
   * grasps the other bearer's right wrist with his left hand"). A lone first
   * bearer also takes the key stance and tips about its feet by the pair's
   * balance, which rises over the reach and falls
   * after the release. Two helpers keep their own stances.
   *
   * Refusals:
   *
   * - `parameter` (axis `partners.<role>`): this law's performer is not the
   *   role's; (axis `secondKey` or `partners.second`): a second helper without
   *   its key, or a key without the helper; (axis `key.holds[i].grips` or
   *   `secondKey.holds[i].grips`): a hand clasped on its own bearer, or on
   *   another bearer when there is none; (axis `key.holds[i].grips.region`): a
   *   hand gripping its own wrist; (axis `key.rests` or `secondKey.rests`): a
   *   key that names no resting region and locks no hand under the body; (axis
   *   `reach`, `to` or `back`): the window's instants out of order; (axis
   *   `extra`): a negative extra load;
   * - `participant` (axis `partners.<role>`): a named performer is not in the
   *   scene;
   * - `reach` (axis `key.holds`): no stance and borne legs within their ranges
   *   bring the held regions within the bearer's arms by any grip of the key;
   * - `participant` (axis `extra`): the borne moment about the bearer's base
   *   exceeds the bearer's own (`m d <= M h`), so no lean balances the pair.
   *
   * Variation: none of its own. The key is the law's, and the solve depends on
   * the bodies alone; the hands' paths vary as the arm planner varies them.
   *
   * Source: static equilibrium of a rigid body on point supports for the load
   * shares; the parent constraint at a key offset for the riding body, as a
   * held object keeps its offset in the hand; the two-hand and four-hand seat
   * carries of US Army MD0001 (Emergency Medical Care, §2-21 and §2-22) for the
   * clasped seat; the controlled lowering of a falling person (never caught or
   * held up: the helper behind, the body slid down the helper's thigh, the head
   * protected first) of Clinical Skills for Health Professionals §3.7 and the
   * UCSF catch-and-glide guide for the lying set-down.
   *
   * @param context The occurrence's context.
   * @param props The role, the performers, the keys, the extra load and the
   *   window.
   * @returns The placed role, or the parameter, participant or reach findings
   *   from preparing it.
   */
  export function couple<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBearing.ICouple<Instant>,
  ): ReturnType<typeof motionHumanBearingCouple<Instant>> {
    return motionHumanBearingCouple(context, props);
  }
}
