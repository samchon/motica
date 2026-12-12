import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareAuthoredHumanHeadPlacement,
} from "../internal/head-placement/prepareAuthoredHumanHeadPlacement";
import { createHumanTrunkPitchKey } from "../internal/trunk-authoring/createHumanTrunkPitchKey";
import { prepareAuthoredHumanTrunkBow } from "../internal/trunk-authoring/prepareAuthoredHumanTrunkBow";
import {
  prepareAuthoredHumanTrunkCounterbalance,
} from "../internal/trunk-authoring/prepareAuthoredHumanTrunkCounterbalance";
import { prepareAuthoredHumanTrunkLean } from "../internal/trunk-authoring/prepareAuthoredHumanTrunkLean";
import { prepareAuthoredHumanTrunkTurn } from "../internal/trunk-authoring/prepareAuthoredHumanTrunkTurn";
import { prepareHumanTrunkLateralReach } from "../internal/trunk-authoring/prepareHumanTrunkLateralReach";
import {
  prepareHumanTrunkRemainingFlexion,
} from "../internal/trunk-authoring/prepareHumanTrunkRemainingFlexion";
import { prepareHumanTrunkWithinReach } from "../internal/trunk-clearance/prepareHumanTrunkWithinReach";
import { prepareAuthoredHumanTrunkCrouch } from "../internal/trunk-crouch/prepareAuthoredHumanTrunkCrouch";

/**
 * Moves the body above the legs: a lean, a turn about the vertical, a crouch
 * into the knees, a bow from the hips, a head brought onto a contact, a
 * counterbalance under a limb held out, and the one lean an act needs to keep
 * its goals within reach.
 *
 * Use it whenever the trunk moves over planted feet. A body leaving its feet (a
 * fall, a tip, a carry) is `AutoMovieMotionHumanPose.root`'s; the gaze and a
 * head roll with no contact are `AutoMovieMotionHumanLook`'s, while a head that
 * touches something (a kiss, a chin on a shoulder) is `head`'s; angles added to
 * a few joints with no trunk geometry are `AutoMovieMotionHumanPose.add`'s.
 *
 * To anticipate a later movement, set `prepares` on a lean, crouch, bow or
 * counterbalance. The part opens by the performer's postural lead before that
 * movement (Aruin and Latash 1995, longer for an elite), still reaches full
 * weight at the original instant, and reports its lead in `variations`.
 *
 * Every command takes the act's phases and an influence over two of their
 * instants. Its angle, depth or shift at a second is the stated value times the
 * influence's weight there, minimum-jerk on each ramp (Flash and Hogan 1985),
 * so it starts from the posture it is given, holds its value times the peak
 * between the ramps, and is gone by the window's close. The planted legs keep
 * their goals throughout: a command that moves the hips lowers the root until
 * both legs reach their feet, so the feet stay on their plants.
 *
 * The lean, the turn, the crouch and the bow claim their channels exclusively,
 * as primitives: an act holds at most one of them on the trunk at a time. The
 * counterbalance and `within` are modifiers, so they adjust whatever the
 * primitives left. A lean that keeps goals within reach is never solved by the
 * command that asks it: the command lists its goals in its part's `leans`, and
 * `AutoMovieMotionHumanAuthoring.act` solves one `within` over every part's
 * goals.
 *
 * The spine's share of a lean comes from the defaults `trunk.share.lumbar`,
 * `trunk.share.thoracic` and `trunk.share.cervical` (Esola et al. 1996, Spine
 * 21:71), a turn's split from `trunk.twist.lumbar` and `trunk.twist.thoracic`,
 * a knee crouch's ankle, heel lift and joint timing from the `crouch.*` keys,
 * and the reach a goal may use from `reach.margin` when the goal states none;
 * each part reports the defaults it read.
 *
 * The example leans 15 degrees forward over the act's hold, the spine and
 * pelvis sharing it by the lumbopelvic rhythm, rising from the approach and
 * gone by the end.
 *
 * @example
 *   const lean = AutoMovieMotionHumanTrunk.lean(context, {
 *     phases,
 *     start: "approach",
 *     end: "end",
 *     toward: { type: "heading", azimuth: 0 },
 *     angle: 15,
 *   });
 *   if (!lean.success) return lean;
 */
export namespace AutoMovieMotionHumanTrunk {
  /**
   * Read an entry-relative pitch key for a support fit.
   *
   * The key keeps the entry's joints and roll, and leaves yaw and lift
   * unchanged. Positive angles pitch the trunk forward or backward as stated.
   *
   * @param context The entry posture the key is relative to.
   * @param props The pitch direction and angle in degrees, or the entry key.
   * @returns The preferred pose before the supporting contacts are fitted.
   */
  export function pitchKey(
    context: IAutoMovieMotionHumanActionContext,
    props?: IPitchKey,
  ): IAutoMovieMotionHumanExerciseKey.IKey {
    return createHumanTrunkPitchKey(context, props);
  }

  /** The direction and size of an entry-relative pitch. */
  export interface IPitchKey {
    /** Which way the trunk pitches about the hips. */
    direction: "forward" | "backward";

    /** The angular offset in degrees. */
    degrees: number;
  }

  /** Bows the selected joints by a share of their remaining flexion. */
  export function prepareRemainingFlexion(
    bones: readonly AutoMovieHumanoidBone[],
  ): (
    posture: IAutoMovieMotionHumanPosture,
  ) => (share: number) => IAutoMovieMotionHumanPosture {
    return prepareHumanTrunkRemainingFlexion(bones);
  }

  /**
   * Finds the least admitted lean whose shoulder reaches the target's
   * lateral line and lies within reach, or uses the lean limit.
   *
   * Within the nonnegative angle range from zero to `limit`, the combined
   * lateral-line and reach conditions must stay true once met. The
   * shoulder reader gives the world point for a trial angle in degrees.
   *
   * @param props The shoulder reader, world target, outward side, reach in
   *   metres and maximum lean in degrees.
   * @returns Zero when upright reaches, otherwise the first admitted angle
   *   to the film's angular refinement, or the limit.
   */
  export function lateralReach(props: {
    shoulder: (degrees: number) => IAutoMovieVector3;
    target: IAutoMovieVector3;
    side: -1 | 1;
    reach: number;
    limit: number;
  }): number {
    return prepareHumanTrunkLateralReach(props);
  }

  /**
   * Leans the trunk along a direction by an angle, or by the least lean that
   * keeps goals within reach.
   *
   * Use it for a lean over planted feet: a recoil from a threat (`toward` a
   * target with `away`, `share: "hips"`), a lean toward a listener, a lean that
   * lets the hands reach a table (`within`). For a deep forward bend from the
   * hips use `bow`; for sinking into the knees use `crouch`; for a body tipping
   * off its feet use `AutoMovieMotionHumanPose.root`.
   *
   * With `toward` and `angle`, the lean is shared between the pelvis and the
   * spine as `share` says (`rhythm` when absent: the lumbopelvic rhythm of
   * Esola et al. 1996 forward, a pelvic tilt in any other direction), and the
   * hips travel `shift` metres along it. With `toward` and `shift` and no
   * angle, the hips travel with the trunk upright: a weight shift over planted
   * feet. A direction read from a target is the horizontal direction from the
   * hips to the target's origin, measured on the posture at the window's
   * opening when `frozen` and at every second when `live`. With `within`, the
   * command lists the goals in its part's `leans`, with the window's opening,
   * full weight, last full weight and close as their `start`, `time`,
   * `holdEnd` and `end`; the act's `within` solves them.
   *
   * The stated lean is a primitive on the root and the trunk, and on the head
   * when the spine share gives the cervical joint a weight; another part may
   * not claim those channels over the window. A lean with a spine share reports
   * the defaults `trunk.share.lumbar`, `trunk.share.thoracic` and
   * `trunk.share.cervical`. The part names no events.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the direction and angle, the share,
   *   the hips' travel and the goals kept within reach.
   * @returns The part, or a parameter finding on `toward` or `angle`
   *   when only one of the two is given (fix: give both, or neither with goals
   *   in `within`), or when neither is given with no goals (fix: give a
   *   direction and an angle, or the goals); on `angle` when it is not positive
   *   (fix: give a positive angle and point `toward` where the lean goes), or
   *   when the share's joints cannot take it from the posture at the window's
   *   opening, with `feasible` the largest angle they take along that direction
   *   (fix: lean less, or use `share: "hips"`); with `share: "ankles"`, when
   *   the planted ankles' dorsiflexion (forward) or plantar flexion (backward)
   *   room from that posture is less than the tilt along the facing, with
   *   `feasible` that room (fix: lean less, or share the lean with the hips).
   * A back or chest goal places the upper back or sternum.
   */
  export function lean<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrunk.ILean<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanTrunkLean<Instant>> {
    return prepareAuthoredHumanTrunkLean<Instant>(context, props);
  }

  /**
   * Leans the trunk by the least forward hinge about the hip joints that keeps
   * every goal of an act within reach: the lean
   * `AutoMovieMotionHumanAuthoring.act` adds once over every part's `leans`.
   *
   * A law rarely calls it: `act` calls it with the goals every part listed. To
   * ask for such a lean, give the goals to `lean`'s `within`, or let the
   * reaching part list them. For a stated angle use `lean` with `toward`.
   *
   * A hand goal's hinge at a second of its hold is the least that brings its
   * hand within its margin of the arm's reach (`IAutoMovieMotionGoal.margin`: a
   * share of the arm's length, or the reach at the elbow's least flexion; the
   * defaults' `reach.margin` when absent). A head goal's (a peek past a wall's
   * end) is the least that carries the head point to the goal within its
   * position tolerance (the defaults' `contact.point` when absent): the point
   * moves on a circle about the hip axis and the neck is not used, since a head
   * contact led by the neck is `head`'s. Both are closed forms on the posture
   * so far at that second, so the lean follows the goal and straightens as it
   * comes nearer. Before `time` the goal's hinge is the one at `time`, and after
   * `readEnd` (`holdEnd` when absent) the one at `readEnd`: a hold whose base and goal
   * are fixed keeps its pose, so a goal read at `time` alone holds one lean. The
   * hinge at a key is the least angle in the intersection of all fully held
   * goals' ranges. Goals ramping in or out can increase that angle within the
   * shared range. Each goal's minimum-jerk weight goes from 0 at `start` to 1 at
   * `time`, holds until `holdEnd`, then falls to 0 at `end`. The hip joints
   * stay where they are, so the legs keep their goals.
   *
   * The shared range is prepared at each boundary and tracking key. The
   * goal that empties the range identifies its own refusal axis.
   *
   * The part is one `aim`-stage modifier on the root and the trunk, named
   * `trunk.within`, and lists no `leans` of its own; it reports the default
   * `reach.margin` when a hand goal states no margin and `contact.point` when a
   * head goal states no tolerance, and names no events. A part with no goals
   * has no modifier.
   *
   * @param context The occurrence's context.
   * @param props The goals, each over its window, in part order.
   * @returns The part or a finding of kind `parameter` on
   *   `leans[i].goal.effector` for an effector other than a hand, a head point
   *   or a held prop (fix: name one of these goals, or state the lean with
   *   `toward` and `angle`); `reach` on `leans[i].goal.target` when no hinge
   *   within the hips' remaining flexion (and the hinges the earlier goals
   *   admit) reaches the goal, with `value` 0 and `feasible` the range up to
   *   the largest offset, metres along the goal's `approach` (the line from the
   *   carried shoulder or head point toward the goal when absent), at which the
   *   goal would be reached at that second: negative when it must come nearer
   *   (fix: move the goal by that offset, or step or kneel closer first).
   */
  export function within(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrunk.IWithin,
  ): ReturnType<typeof prepareHumanTrunkWithinReach> {
    return prepareHumanTrunkWithinReach(context, props);
  }

  /**
   * Turns the trunk about the vertical by a yaw, or toward a target.
   *
   * Use it for a twist of the trunk over planted feet: a wind-up, a turn toward
   * a neighbour, the trunk's part of a throw. For a turn of the whole body on
   * its feet use a step; for a gaze that recruits the trunk as it needs, use
   * `AutoMovieMotionHumanLook.at`.
   *
   * The yaw is a twist shared by the lumbar and thoracic joints in the
   * defaults' `trunk.twist.lumbar` and `trunk.twist.thoracic` shares, each
   * within its range; where one reaches its range, the other takes the rest. A
   * target's yaw is the azimuth of its origin from the hips' facing, read on
   * the posture at the window's opening when `frozen` and at every second when
   * `live`. With `righting`, the neck and the head take the turn back within
   * their ranges, half each, so the head keeps facing where it did (the
   * head-righting reflex).
   *
   * The part adds joint tracks on the trunk, and on the neck and head with
   * `righting`. The base retains its foot motion and contacts. The part
   * reports the two twist shares it read and names no events.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the yaw or target and the righting.
   * @returns The part, or a parameter finding on `by.degrees` or
   *   `by.target` when the lumbar and thoracic joints cannot take the yaw from
   *   the posture at the window's opening, with `feasible` the yaw they take on
   *   that side (fix: turn less, or turn the feet with a step first).
   */
  export function turn<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrunk.ITurn<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanTrunkTurn<Instant>> {
    return prepareAuthoredHumanTrunkTurn<Instant>(context, props);
  }

  /**
   * Lowers the hips into the knees, inclining the trunk forward over them by
   * the lumbopelvic rhythm.
   *
   * Use it for a squat, a crouch, the dip before a jump or a load taken into
   * the legs: give the depth as a knee flexion (`{ type: "knee", degrees }`,
   * about 100 for a parallel squat and 150 for a deep one, Escamilla 2001) so
   * one depth fits every body, or in metres when a height is what matters. For
   * a bow with straight legs use `bow`; for kneeling, sitting or lying use
   * `AutoMovieMotionHumanBase`.
   *
   * The legs are planted where the posture at the window's opening puts the
   * feet, so the knees bend under the sinking hips whatever the action before
   * left: a stance with leg goals, or legs held by joint angles alone. The
   * pelvis takes no more of the inclination than the planted legs' hip flexion
   * leaves it, and the spine takes the rest.
   *
   * A depth in metres lowers the hips by it and moves them `back`. A knee depth
   * (`IAutoMovieMotionHumanTrunkKnee`) tilts the shank by the crouching
   * ankle's dorsiflexion (the `crouch.ankle` default, 28 degrees, Hyodo et al.
   * 2017, within the ankle's range) plus the heel lift (`crouch.heel` with
   * `heels: "up"`) and the thigh by the rest of the knee flexion, places the
   * hip joints over the ankles from the leg's two lengths, and on the way down
   * lets the heel rise about the toes' joint once the ankle reaches its range;
   * its inclination stops where the lumbar and thoracic joints' reach ends once
   * the pelvis has no room. Its joints keep the measured order of a bodyweight
   * squat's descent (Zawadka et al. 2020, J Sports Sci Med 19:500): the pelvis
   * reaches its tilt at the `crouch.pelvisPeak` share of the rise (0.66) and
   * the ankle its dorsiflexion at `crouch.anklePeak` (0.88), each then holding,
   * while the knee, the hips and the spine take the whole rise. Every joint
   * returns over the one fall, since the ascent's order was not measured.
   *
   * The part is a primitive on the root, the trunk and the planted legs; a knee
   * depth reports the `crouch.*` defaults it read, and the part names no
   * events. A balance shift over the feet is
   * `AutoMovieMotionHumanBalance.keep`'s, added as its own part.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the depth, the inclination, the hips'
   *   travel back and the planted legs.
   * @returns The part or a finding of kind `parameter`: on `depth` or `pitch`
   *   when it is negative (fix: give 0 or more); on `depth.degrees` when a knee
   *   depth is not positive (fix: give the knee's flexion in positive degrees),
   *   or when its thigh leaves the hip's flexion range no room, with `feasible`
   *   the deepest knee flexion the heels allow (fix: crouch less deep, or raise
   *   the heels with `heels: "up"`); on `back` or `legs` given with a knee
   *   depth, which places the hips by the legs' geometry and plants both (fix:
   *   omit them, or give the depth in metres).
   */
  export function crouch<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrunk.ICrouch<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanTrunkCrouch<Instant>> {
    return prepareAuthoredHumanTrunkCrouch<Instant>(context, props);
  }

  /**
   * Brings a head point to a goal with the spine and the neck: a kiss, a chin
   * on a partner's shoulder, the back of the head or a temple against a
   * partner.
   *
   * Use it when the head itself makes a contact. For a gaze with no contact use
   * `AutoMovieMotionHumanLook.at`; for a head roll use
   * `AutoMovieMotionHumanLook.tilt`.
   *
   * The head point is the goal's `IHead` effector (the forehead, the crown, the
   * mouth, the chin or the back of the head: the body's own surface region of
   * that name), carried onto the goal's frame, offset by the goal's `offset`.
   * A `live` goal (the default for a site on another entity) is read at the
   * contact keys. A `frozen` goal (the default for other frames) is read at
   * the opening. At preparation keys, the engine's FABRIK chain reach
   * (Aristidou and Lasenby 2011) fits the spine through the head within each
   * joint's range, starting from the posture beneath. Playback reads the
   * prepared tracks: zero weight at `start`, full weight at `time` through
   * `holdEnd` (`time` when absent), and zero at `end`. With `turn`, the
   * neck and the head first turn by it, half each, so the noses clear in a
   * cheek kiss and the head point still lands on the goal. For contact with
   * another head, the fit also keeps the two head colliders within the film's
   * skin allowance at each contact key. Where prescribing a tip rotation
   * cannot clear the contact, the joint-limited point-and-normal fit frees
   * rotation about the contact normal while keeping the point on its goal.
   * A remaining overlap is resolved against the displayed collider gap.
   * With `lean`, the
   * body above the hip joints first hinges forward by the hinge that carries
   * the head point nearest the goal (within the hip flexion the planted legs
   * leave; the legs keep their goals), and the spine and the neck close the
   * rest, as a person leans in to kiss; without it the hips and the legs stay
   * as they are. Every stage is weighed by the same weight. Skill and seed
   * change nothing here.
   *
   * The part is a primitive on the trunk and the head (and the root with
   * `lean`); it reports the default `contact.point` it judges the reach by and
   * names no events.
   *
   * @example
   *   // Lean in and kiss a partner's right cheek, the head turned to the right.
   *   AutoMovieMotionHumanTrunk.head(context, {
   *     phases,
   *     start: "start",
   *     time: "contact",
   *     holdEnd: "release",
   *     end: "end",
   *     goal: {
   *       effector: { type: "head", point: "mouth" },
   *       target: { type: "site", entity: "partner", site: "cheekRight" },
   *     },
   *     lean: true,
   *     turn: -30,
   *   });
   *
   * @param context The occurrence's context.
   * @param props The phases, the head goal and its instants.
   * @returns The part or a finding of kind `parameter` on `goal.effector` for an
   *   effector other than a head point (fix: bring a hand with
   *   `AutoMovieMotionHumanReach.arm`, or name a head point); `parameter`, as
   *   the phases' influence refuses its window, when `time` comes before `start`
   *   or `end` before `holdEnd` (fix: order the instants start, time, holdEnd, end);
   *   `reach` on `goal.target` when, at `time` or at `holdEnd`, no pose of the
   *   spine and the neck within their ranges brings the head point within the
   *   `contact.point` default of the goal, with `value` the miss in metres
   *   (fix: bring the target nearer the head, or step or lean closer first).
   * When both feet support the posture, `recourse` tries the requested heel
   * rise or knee lowering in order, fitting only at the prepared keys.
   */
  export function head<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrunk.IHead<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanHeadPlacement<Instant>> {
    return prepareAuthoredHumanHeadPlacement<Instant>(context, props);
  }

  /**
   * Bows from the hips: the body above the hip joints pitches forward about
   * them, the hips move `back`, the legs keep their goals, and the head stays
   * on the trunk's line.
   *
   * Use it for a bow, a forward hinge with straight knees, or a lean over a
   * table at the hips. For a lean shared with the spine use `lean`; for a bend
   * into the knees use `crouch`. A look during the bow is
   * `AutoMovieMotionHumanLook.at`'s. Use `prepares` for a bow that begins
   * before a movement. Proficiency sets the anticipatory lead within the act,
   * while the stated pitch, peak time and end stay fixed. The seed does not
   * change the lead.
   *
   * The part is a primitive on the root and the trunk. It reports the lead when
   * `prepares` is set, reads no defaults and names no events.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the pitch, the hips' travel back and
   *   the movement's opening instant when the bow leads another movement.
   * @returns The part, or a parameter finding on `angle` when it is not
   *   positive (fix: give a positive pitch), or when it passes the hip flexion
   *   the planted legs leave at the bow's opening, including any lead, with
   *   `feasible` that flexion (fix: bow less, or stand the feet nearer under
   *   the hips).
   */
  export function bow<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrunk.IBow<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanTrunkBow<Instant>> {
    return prepareAuthoredHumanTrunkBow<Instant>(context, props);
  }

  /**
   * Moves the hips back along the facing under a limb held out ahead (a kick's
   * leg, a load at arm's length) and forward again as it returns, by the least
   * shift that puts the centre of mass of the posture at `time` over the feet
   * where they bear.
   *
   * Use it when a limb held out ahead would tip a standing body: a kick, a load
   * at arm's length, a long reach. For a lean the law states use `lean`; for a
   * general centre-of-mass hold over the feet use
   * `AutoMovieMotionHumanBalance.keep`. Skill reaches it only through
   * `prepares`, the anticipatory lead before the limb moves.
   *
   * The shift is solved once on the posture beneath at `time`, including a
   * limb held out by another part. The influence weighs the additive root
   * shift, and the supporting legs close again on the stance's ankles. A
   * shift within film refinement leaves the stance alone. It reports no
   * defaults and names no events.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window and the instant of fullest extension.
   * @returns The part or a finding of kind `base` on `balance` when no place of
   *   the hips the search reaches brings the centre of mass inside the feet
   *   (fix: pitch the trunk less, hold the limbs nearer, or give the body a
   *   support or a step).
   */
  export function counterbalance<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrunk.ICounterbalance<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanTrunkCounterbalance<Instant>> {
    return prepareAuthoredHumanTrunkCounterbalance<Instant>(context, props);
  }
}
