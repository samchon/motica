import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  readHumanMeetingLinkPart,
} from "../internal/linked-meeting/readHumanMeetingLinkPart";
import { HUMAN_MEETING_KINDS } from "../internal/meeting-contacts/HUMAN_MEETING_KINDS";
import {
  prepareHumanMeetingClasp,
} from "../internal/meeting-contacts/prepareHumanMeetingClasp";
import {
  prepareHumanMeetingShare,
} from "../internal/meeting-contacts/prepareHumanMeetingShare";
import {
  readHumanMeetingDwellSeconds,
} from "../internal/meeting-contacts/readHumanMeetingDwellSeconds";
import {
  prepareHumanMeetingMesh,
} from "../internal/meeting-pose/prepareHumanMeetingMesh";
import {
  prepareHumanMeetingCue,
} from "../internal/meeting-timing/prepareHumanMeetingCue";
import {
  readHumanMeetingWaitSecond,
} from "../internal/meeting-timing/readHumanMeetingWaitSecond";
import { prepareHumanMeetingLinkPair } from "../internal/prepared-tracks/prepareHumanMeetingLinkPair";

/**
 * What the performers of one meeting read in common: the meeting's key pose
 * adapted to their own bodies.
 *
 * Every role's law reads the same record. A meeting's record is a pure function
 * of the bodies and the meeting, never of which role asks first, so no law
 * derives its partner's side of a contact.
 */
export namespace AutoMovieMotionHumanMeeting {
  /**
   * The contacts made together, as data: each kind's roles, each role's
   * contact (a hand surface at a height band, or a site of its own body) and
   * the timing of the approach and the dwell. `share` evaluates an entry, so
   * a law names a kind and computes nothing of it.
   *
   * The table is closed and grows additively. Each entry names its sources;
   * a value no study settles yet is provisional and names the measurement
   * that would settle it.
   */
  export const KINDS: Readonly<
    Record<IAutoMovieMotionHumanMeeting.Kind, IAutoMovieMotionHumanMeeting.IKind>
  > = HUMAN_MEETING_KINDS;

  /**
   * Give every performer of a contact made together (a hand-over, a handshake,
   * a high five) the same meeting: where each contact is, which way it faces,
   * and when the performers meet.
   *
   * Use it in each role's law of a two-person contact, so no law guesses its
   * partner's side. To adapt a whole two-person key pose to both bodies (an
   * embrace, a lift), use `mesh` on the meeting this returns. Use `link` to
   * carry a hand on an already placed partner's body region during travel.
   *
   * `kind` selects an entry in `KINDS`. Every role's law supplies the same
   * list of role names, performers and contacting hands. Each name and
   * performer occurs once, and this performer plays one role. `prop` names
   * the prop being passed or touched, when applicable. `time` sets the
   * earliest film second of contact and defaults to the natural arrival.
   * `hold` gives the dwell in seconds and defaults to the entry's dwell at
   * the roles' skills.
   *
   * For meetings with a hand contact, the acting shoulder is the pivot and
   * the arm's reach extends to the palm's middle. In `kissHand`, the mouth
   * pivots about the hips as the kisser bows. The contact lies at the mean
   * hand-band height in the vertical plane through the pivots. It uses the
   * same share of both arms' reach or lies on the bowing role's sphere.
   * Each surface faces as its entry declares. The approach reads
   * `AutoMovieMotionHumanVariation.accuracy` at each role's skill and the
   * entry's width. Contact starts at the slower arrival and lasts for the
   * longest dwell.
   *
   * Every role reads the same `meeting`, whichever plans first. Its `frames`
   * lie at each role's contact point in world space, with the meeting heading
   * turned so `+Y` matches the role's outward normal. A solid handshake turns
   * each palm's `+Z` from level toward its partner to the fitted clasp. The
   * return gives the kind's amplitude when it declares one.
   * `time` is the contact
   * second since this action's start. With only one performer named, the
   * meeting gives default targets ahead of that performer.
   * `backToBack` places the two upper-back targets on the same vertical plane,
   * each at its own height. The acting laws own the lean and support windows.
   * `armWrestle` fits one fixed key from both seated entries. The author
   * gives the world clasp frame and the finite face whose origin each elbow
   * bears on at its seated entry. The arms reach the frame simultaneously,
   * with the seated bases fixed. Its dwell defaults to zero.
   *
   * - `participant` on `roles` when this performer plays no role. Assign it
   *   one of the meeting's roles.
   * - `participant` on `roles[i].subject` for an unavailable performer or one
   *   who already plays another role. Name a distinct performer of this
   *   performance.
   * - `parameter` on `roles[i].name` for an unknown or repeated role. Name
   *   each role of the kind once.
   * - `reach` on `roles` when the contact lies beyond a hand role's reach or
   *   a bowing role stands too close or too far for its band. Use the feasible
   *   floor gap in the refusal.
   * - `affordance` on `elbows.<role>` for an unavailable, moving or missed
   *   tabletop support. Place the seated elbow on the declared face first.
   *
   * Each role's approach and dwell read its skill with no random draw.
   *
   * Source: the shared-contact rule of the motion laws (contacts between
   * performers), computed once for all roles; Fitts's law for the approach
   * (Fitts 1954); each entry's own sources.
   *
   * @example
   *   // Each partner's law names the same roles; this one is the initiator.
   *   const shared = AutoMovieMotionHumanMeeting.share(context, {
   *     kind: "handshake",
   *     roles: [
   *       { name: "initiator", subject: context.subject, side: "right" },
   *       { name: "responder", subject: partner, side: "right" },
   *     ],
   *   });
   *   const palm = shared.frames.initiator; // where this right palm meets
   *   const time = shared.time; // when, since this action's start
   *
   * @param context The occurrence's context.
   * @param props The kind, its roles, the prop, the given second and the hold.
   * @returns The meeting, each role's contact frame and the contact's second,
   *   or the `participant`, `parameter`, `affordance` or `reach` findings above.
   */
  export function share(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanMeeting.IShare,
  ): ReturnType<typeof prepareHumanMeetingShare> {
    return prepareHumanMeetingShare(context, props);
  }

  /** Read the shared seconds from contact to release for either role. */
  export function dwell(shared: IAutoMovieMotionHumanMeeting.IShared): number {
    return readHumanMeetingDwellSeconds(shared);
  }

  /**
   * Fit two same-side palms around an authored contact and prepare the first hand.
   *
   * Stage the two bodies at the contact with opposed palm normals and distinct
   * subject ids. The fit tests turns in each palm's plane at the contact and
   * at both ends of its vertical travel. It prefers reachable turns in the
   * lowest attained RULA upper-arm band. A pair whose open digits clear both
   * forearms ranks ahead of an intersecting pair. If none clears, the result
   * gives the least penetration as negative clearance. If an arm has no
   * reachable turn, its fits still participate in the ranking.
   * With `fixedAttitude`, the supplied finger directions define the wrists'
   * attitudes during the fit and digit closure.
   *
   * The turns and any finger closure use subject order. With `close`, the
   * first subject closes against the other open hand, then the other closes
   * against that closed hand. `close: false` returns the selected hand open.
   * The result fixes the wrist at the contact and carries its arm reference.
   * The caller owns timing, contact windows and the motion between keys.
   *
   * @param props The entered hands, contact and vertical reach reserve.
   * @returns The first input hand's wrist and fingers, and the pair's clearance.
   */
  export function clasp(
    props: IAutoMovieMotionHumanMeeting.IClasp,
  ): IAutoMovieMotionHumanMeeting.IClasped {
    return prepareHumanMeetingClasp(props);
  }

  /**
   * Keep a hand on an already placed partner's body region during travel.
   *
   * Use `lead` over the performer's prepared walking or dancing base. With
   * `follow`, name the partner's earlier `anchor` and begin the hold at its
   * first toe-off. The performer follows the complete straight, grounded
   * walk of an identical rig from matching plants, delayed by `delay` or the
   * seeded touch reaction. The hold must cover the delayed final foot plant.
   * Plan the partner first, with the receiving regions free of this hold.
   * Each hand hold uses a different hand and names a region on `partner`.
   * The palm is the default surface. The back of the hand and wrist are also
   * supported when the rig places them on the hand bone. A `grip` may name the
   * grip socket and adds a closing finger shape. A `bear` places the chosen
   * surface without adding a finger shape or a load.
   *
   * The arm holds the surface on the live region from `start` up to `end`, or
   * through the action's final sample if `end` is omitted. The wrist's attitude
   * at closure is carried in the site's frame. Preparation fits and checks
   * the hold boundaries, the phase keys, and the toe-offs and heel strikes
   * supplied by the prepared base and the follow schedule. Playback uses the
   * prepared limb curves and the partner's current frame. Keep the site
   * reachable between keys and author any approach or return separately.
   *
   * A single segment `bear` in role `lead` retains the staged posterior elbow
   * surface, forearm midpoint or sternum without carrying weight. The sternum
   * meets the partner's `upperBack` and needs a prepared base beneath the
   * command that holds the displayed root and joints.
   * Give the partner's earlier standing action as `anchor` and keep both poses
   * still on their ground plants through the hold. The staged surfaces must
   * touch and face each other within the film bounds. Author the approach and
   * departure around the hold.
   *
   * These sites can also bear during a shared world translation.
   * Give each performer its own complete unplanted base with fixed joints
   * and root attitude. Put the bearing performer's base beneath the command
   * and anchor the partner's earlier placed base. The prepared world root
   * curves must carry both bodies by the same displacement through the hold
   * on the film clock. One affine or constant-acceleration cell can cover the
   * hold. A minimum-jerk sequence may span interior stops when both bodies
   * share the film stop times, world travel and relative positions at those
   * stops. The placed surfaces and colliders must meet at opening. The contact
   * carries zero load and adds no pose motion.
   *
   * Hand holds report `reach.margin` and `contact.touch`. Each admitted hold
   * publishes a person contact window. Only an omitted follower delay draws
   * from skill and seed.
   *
   * Sawers et al. (2017, doi:10.1186/s12984-017-0217-2) motivate keeping the
   * hands in contact during stepping. Charbonneau et al. (arXiv:2408.05301v3,
   * §§3.2, 4) separate the hand task from the stepping controller.
   *
   * @param context The occurrence's context.
   * @param props The partner, the holds, the role and the window.
   * @returns The prepared link and any findings. If hand fitting fails after
   *   the follower walk was prepared, the result keeps the walk alone.
   */
  export function link<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props:
      | IAutoMovieMotionHumanMeeting.ILink<Instant>
      | IAutoMovieMotionHumanMeeting.ILinkPairPart,
  ): ReturnType<typeof readHumanMeetingLinkPart<Instant>> {
    return readHumanMeetingLinkPart<Instant>(context, props);
  }

  /**
   * Prepare both performers of a compliant link before placing their walks.
   *
   * The follower reuses the leader's complete native straight walk on a shared
   * rig, or supplies its own native walk with the same step order and times
   * relative to gait opening. The declared lag offsets the follower's footfalls
   * in either case. A damped spring eases their horizontal root separation
   * from its opening offset toward the authored rest offset, relative to the
   * independent walking motion. The offsets conserve the mass-weighted
   * horizontal centre of that gait. Each gait keeps its world-space foot paths. The
   * follower's hand closes on the leader's current site without a read back
   * from the leader into the follower. Place the leader first and use each
   * role's `link(context, { pair })` as its base.
   *
   * Refuses a cut gait, moving or elevated support, an insufficient hold or
   * an offset that would take a foot or the held site out of reach.
   *
   * @see {@link https://arxiv.org/html/2408.05301v3#S4.SS2 Charbonneau et al., separate stepping and hand impedance}
   */
  export function prepareLinkPair<Instant extends string>(
    props: IAutoMovieMotionHumanMeeting.ILinkPair<Instant>,
  ): IAutoMovieResult<
    IAutoMovieMotionHumanMeeting.IPreparedLinkPair,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanMeeting.IPreparedLinkPair | null
  > {
    return prepareHumanMeetingLinkPair(props);
  }

  /**
   * When to wait until for another performer's or an entity's event: a receiver
   * opening its hand as the giver lets go, a rider rising as the horse's
   * diagonal lands.
   *
   * Use it to time this action's instant to a partner instead of a fixed delay.
   * To make the contact itself, use `share`.
   *
   * Inputs: `partner`, another action's anchor, or an entity (a horse, a door,
   * a vehicle) whose plan names the event; `event`, the event's name on the
   * partner action, or the instant's name on the entity's plan; `delay`, the
   * reaction delay in seconds added after it (absent: the performer's draw of
   * the generic reaction range, `AutoMovieMotionHumanVariation.reaction`).
   *
   * The result names the partner's available events when the requested event
   * did not play.
   *
   * Variation: the absent delay is the performer's seeded reaction draw
   * (`AutoMovieMotionHumanVariation.reaction`).
   *
   * Source: event-timed coordination of the motion laws; the reaction delay is
   * the defaults table's.
   *
   * @param context The occurrence's context.
   * @param props The partner, its event and the delay.
   * @returns Seconds since this action's start, or the finding that prevented the wait.
   */
  export function wait(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanMeeting.IWait,
  ): ReturnType<typeof readHumanMeetingWaitSecond> {
    return readHumanMeetingWaitSecond(context, props);
  }

  /**
   * Give an animal, a vehicle or another entity a cue at an instant of the act:
   * a rider's leg aid that asks the horse to canter, a whip stroke, a call to a
   * dog.
   *
   * Use it for a signal another entity's own movement answers. The cue moves no
   * part of this body; pair it with the gesture that gives it (a heel pressed
   * in, an arm swung) from the owner that moves that limb.
   *
   * Inputs: `phases`, the act's phases; `entity`, the cued entity's id; `name`,
   * the cue in that entity's vocabulary (`legAid`, `whip`, `halt`); `at`, the
   * instant it is given.
   *
   * Result: a part that writes no track and reports no event or default; it
   * carries one cue (`IAutoMovieMotionHumanPreparedPart.cues`) at the
   * instant's second. The performance publishes it on the entity's cue track
   * before the entity's law plans, and that law admits it or refuses a change
   * no cue asked for.
   *
   * Refusals: none here; the entity's law refuses an unaided change.
   *
   * Variation: none.
   *
   * Source: riding aids as cue tracks (a transition admitted only when an aid
   * cues it).
   *
   * @param _context The occurrence's context, which a cue does not read.
   * @param props The phases, the entity, the cue's name and its instant.
   * @returns The part with the cue.
   */
  export function cue(
    _context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanMeeting.ICue,
  ): IAutoMovieMotionHumanPreparedPart {
    return prepareHumanMeetingCue(_context, props);
  }

  /**
   * Adapt a meeting's key pose to its performers' bodies.
   *
   * Laplacian deformation of the interaction mesh (Ho, Komura and Tai 2010,
   * https://doi.org/10.1145/1778765.1778770) adapts the entire cast together.
   * A tetrahedral mesh over their joints records their spatial relationships.
   * Its deformation fits each body's bone lengths and every declared joint
   * offset. A group may replace a key offset and hold joints at fixed points
   * in the meeting's frame. Each solve begins at the reference pose.
   *
   * The key pose is placed in the meeting's frame and the result is in world
   * metres where the meeting stands. With the reference bodies and unchanged
   * constraints, the key pose is carried as authored. A law hands each role's
   * limb goals and hip shift to the commands that place its body.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context, which reads each role's body.
   * @param props The meeting, its ordered roles, the key pose, contacts and anchors.
   * @returns Each role's adapted pose, or a `parameter` finding when a role repeats
   *   (`roles`), its key pose is absent (`pose.<role>`), a group edge names an
   *   unknown role or joins a role to itself, or an endpoint names an absent
   *   key joint (`contacts[i]` and its fields), or an anchor repeats or names
   *   an absent joint (`anchors[i]` and its fields); `participant`, when the
   *   meeting lacks a named role or the group repeats a performer (`roles[i]`);
   *   `reach` when the mesh cannot satisfy the combined fit (`pose`).
   */
  export function mesh(
    context: IAutoMovieMotionHumanActionContext,
    props:
      | IAutoMovieMotionHumanMeeting.IMesh
      | IAutoMovieMotionHumanMeeting.IGroupMesh,
  ): ReturnType<typeof prepareHumanMeetingMesh> {
    return prepareHumanMeetingMesh(context, props);
  }
}
