import type {
  IAutoMovieResult,
  AutoMovieHumanSide,
  IAutoMovieBodyMeasure,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyJuggled,
  IAutoMovieMotionHumanCustodyPaced,
  IAutoMovieMotionHumanCustodyPushed,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPutDown,
  IAutoMoviePhysicalShapeSphere,
  IAutoMoviePose,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ballistic } from "../internal/custody/ballistic";
import { prepareCustodyCarry } from "../internal/custody/custodyCarry";
import { custodyCede } from "../internal/custody/custodyCede";
import { custodyDemands } from "../internal/custody/custodyDemands";
import { custodyDepth } from "../internal/custody/custodyDepth";
import { custodyGive } from "../internal/custody/custodyGive";
import { custodyHaulLean } from "../internal/custody/custodyHaulLean";
import { custodyHeld } from "../internal/custody/custodyHeld";
import { custodyLaunch } from "../internal/custody/custodyLaunch";
import { custodyLoose } from "../internal/custody/custodyLoose";
import { custodyMass } from "../internal/custody/custodyMass";
import { custodyMeasurePush } from "../internal/custody/custodyMeasurePush";
import { custodyMount } from "../internal/custody/custodyMount";
import { custodyMove } from "../internal/custody/custodyMove";
import { custodyPace } from "../internal/custody/custodyPace";
import { custodyPlace } from "../internal/custody/custodyPlace";
import { custodyPreparePalmGrip } from "../internal/custody/custodyPreparePalmGrip";
import { custodyPreparePutDown } from "../internal/custody/custodyPreparePutDown";
import { custodyPreparePutDownAperture } from "../internal/custody/custodyPreparePutDownAperture";
import { custodyPrepareSelectivePlacement } from "../internal/custody/custodyPrepareSelectivePlacement";
import { custodyPrepareWristAttachment } from "../internal/custody/custodyPrepareWristAttachment";
import { custodyPress } from "../internal/custody/custodyPress";
import { custodyReceive } from "../internal/custody/custodyReceive";
import { custodyRegrip } from "../internal/custody/custodyRegrip";
import { custodyRigidSphere } from "../internal/custody/custodyRigidSphere";
import { custodySeize } from "../internal/custody/custodySeize";
import { custodyStrike } from "../internal/custody/custodyStrike";
import { custodyTool } from "../internal/custody/custodyTool";
import { custodyToss } from "../internal/custody/custodyToss";
import { custodyWristLaunchDirection } from "../internal/custody/custodyWristLaunchDirection";
import { custodyWristRelease } from "../internal/custody/custodyWristRelease";
import { prepareCustodyJuggle } from "../internal/prepared-tracks/prepareCustodyJuggle";
import { prepareCustodyPush } from "../internal/prepared-tracks/prepareCustodyPush";
import { prepareCustodyShareResult } from "../internal/prepared-tracks/prepareCustodyShare";
import { measureCustodyJuggle } from "../internal/prop-custody/measureCustodyJuggle";
import { prepareCustodyCradle } from "../internal/prop-custody/prepareCustodyCradle";
import { prepareBallisticElevation } from "../internal/prop-flight/prepareBallisticElevation";
import { prepareCustodyBend } from "../internal/reference-frames/prepareCustodyBend";

/**
 * Who holds a prop and where it goes next: carried, set to rest, worn, mounted
 * on another prop, handed to a partner, moved along a path with two hands, or
 * launched into flight.
 *
 * A prop a hand grips is rigid in that hand from the instant the grip closed:
 * its world pose is the hand's displayed grip frame (the grip socket's point
 * with the hand bone's rotation) times the stored offset, at every second,
 * whatever moves the body. A hand that holds a prop keeps its digit channels
 * for the hold, so another command's claim on that hand inside the window is
 * refused. A hold that outlasts the action continues into the next one until a
 * custody command ends it.
 *
 * To take a prop up, use `AutoMovieMotionHumanGrip.on` with `take`; Custody
 * starts from a prop a hand already holds. Its `press` binds open palms
 * bearing on a stationary prop, and `AutoMovieMotionHumanHand.press`
 * operates a key or button with a digit.
 *
 * Source: the held-object rule of the motion laws (a prop rides its grip with
 * the offset stored at closure; custody passes without a gap or an overlap).
 */
export namespace AutoMovieMotionHumanCustody {
  /**
   * Carry a held grip site's entered attitude to new palm orientations.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The named grip site and entered palm supply a fixed relative orientation.
   * @evidence contracts/development/implementation.md#principled-implementation The palm uses the normalized surface basis from its forward and normal.
   * @evidence contracts/development/implementation.md#efficient-algorithms Preparation reads the entered hand and grip once.
   */
  export function preparePalmGrip(
    context: IAutoMovieMotionHumanActionContext,
    prop: string,
    site: string,
    side: AutoMovieHumanSide,
  ): ReturnType<typeof custodyPreparePalmGrip> {
    return custodyPreparePalmGrip(context, prop, site, side);
  }

  /**
   * Read the local strike direction of a nominal ball release at fixed speed.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The world target must be ahead of the nominal release at the supplied positive speed in metres per second.
   * @evidence contracts/development/implementation.md#principled-implementation The forward projection admits a target ahead.
   * @evidence contracts/development/implementation.md#efficient-algorithms One nominal solution supplies the strike direction.
   */
  export function wristLaunchDirection(
    frame: IAutoMovieMotionHumanCustody.IWristReleaseFrame,
    target: IAutoMovieVector3,
    speed: number,
  ): ReturnType<typeof custodyWristLaunchDirection> {
    return custodyWristLaunchDirection(frame, target, speed);
  }

  /**
   * Bind the frames that a wrist-fitted in-hand move uses during custody.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The supplied pose provides the wrist bone and the grip socket.
   * @evidence contracts/development/implementation.md#principled-implementation To map a wrist-space displacement to the grip socket, compose the inverse wrist-to-socket frame before the displacement and the original wrist-to-socket frame after it.
   * @evidence contracts/development/implementation.md#efficient-algorithms The body supplies the two requested bone slots once.
   */
  export function prepareWristAttachment(
    body: IAutoMovieMotionHumanActionContext["body"],
    side: AutoMovieHumanSide,
  ): (pose: IAutoMoviePose) => IAutoMovieMotionHumanCustody.IWristAttachment {
    return custodyPrepareWristAttachment(body, side);
  }

  /**
   * Read a single portable rigid sphere, optionally with a centred grip and no drag.
   *
   * @evidence contracts/development/common.md#meaningful-documentation An available shape is the single collider of a rigid portable prop.
   * @evidence contracts/development/implementation.md#principled-implementation The portability check accepts one spherical collider on a movable prop.
   * @evidence contracts/development/implementation.md#efficient-algorithms The sphere check is constant work.
   */
  export function rigidSphere(
    prop: IAutoMovieMotionHumanProp,
    centreSite?: string,
  ): IAutoMoviePhysicalShapeSphere | undefined {
    return custodyRigidSphere(prop, centreSite);
  }

  /**
   * Lay a prop's release at a wrist landmark, retaining its held attitude.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The landmark uses arm lengths in the actor's entry heading.
   * @evidence contracts/development/implementation.md#principled-implementation Translating the prop's frame by the displacement from the displayed wrist to the landmark preserves the entered grip.
   * @evidence contracts/development/implementation.md#efficient-algorithms The entered path resolves a pair of bones once.
   */
  export function wristRelease(
    context: IAutoMovieMotionHumanActionContext,
    { prop, side, landmark, point, time }: IAutoMovieMotionHumanCustody.IWristRelease,
  ): ReturnType<typeof custodyWristRelease> {
    return custodyWristRelease(context, prop, side, landmark, point, time);
  }

  /**
   * Prepare a drag-free velocity reader for a prescribed launch elevation.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The elevation is in degrees above horizontal, and the reader takes world positions in metres.
   * @evidence contracts/development/implementation.md#principled-implementation The original throw range equation solves horizontal travel and vertical rise for speed at a prescribed elevation.
   * @evidence contracts/development/implementation.md#efficient-algorithms Preparation binds the trigonometric terms once per elevation.
   */
  export function prepareElevationAim(
    elevation: number,
  ): (origin: IAutoMovieVector3, target: IAutoMovieVector3) => IAutoMovieVector3 | undefined {
    return prepareBallisticElevation(elevation);
  }

  /**
   * Prepare a held prop's placement and release at its requested destination.
   *
   * Uses the admitted arm transport, grip offset, support recourse and release
   * path. A mount or wear takes custody at placement. A carrier keeps every
   * channel except the working arm and hand.
   *
   * @param context The occurrence, including the held prop and destination.
   * @returns The placement's phases and parts or a finding when the
   *   destination or approach cannot be reached.
   */
  export function preparePutDown(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPutDown.IParams>,
  ): ReturnType<typeof custodyPreparePutDown> {
    return custodyPreparePutDown(context);
  }

  /**
   * Prepare a held prop's placement through a receptacle's opening into its
   * seat: a blade returned to its scabbard.
   *
   * The prop's `via` socket, or its origin, passes the receptacle's `approach`
   * stops, its `aperture` and its `insertion` stops in order, each read at the
   * action's start as its offset from the seat, before it mounts on the seat
   * (`point`) at `placed`, as `preparePutDown` mounts a socket placement; the
   * hand opens and returns as there. The opening and the stops must share the
   * seat's attitude, and the hand carries the prop the whole way. Events:
   * `aperture` when the prop reaches the opening, `placed` (decisive) and
   * `release`.
   *
   * @param context The occurrence, the held prop, the hand and the
   *   receptacle's sites.
   * @returns The placement's phases and parts or findings for the opening,
   *   destination and approach.
   */
  export function preparePutDownAperture(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCustody.IPutDownAperture>,
  ): ReturnType<typeof custodyPreparePutDownAperture> {
    return custodyPreparePutDownAperture(context);
  }

  /**
   * Prepare a selected item's placement while the same hand retains a second item.
   *
   * The hand acquires and stores the retained item against the palm, then
   * pinches the selected item and places it flush on the receiving face.
   * Settlement mounts the selected item and the retained item stays in hand.
   * Compose the returned phases and base with the action's authoring data.
   *
   * @returns The phases and base or findings for the grips, tabletop and transport.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The working hand acquires both named loose items and keeps one in its palm while placing and releasing the other.
   * @evidence contracts/development/implementation.md#principled-implementation The plan transitions from the retained item's pinch to the palm grip, then from the selected item's pinch to tabletop support.
   * @evidence contracts/development/implementation.md#efficient-algorithms The command screens the box turns and fits the selected posture paths before sampling.
   */
  export function prepareSelectivePlacement(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ISelectivePlacement,
  ): ReturnType<typeof custodyPrepareSelectivePlacement> {
    return custodyPrepareSelectivePlacement(context, props);
  }

  /**
   * Cradle a carried body in an elbow's crook with an optional rocking sway.
   *
   * The nape or crook site settles into the designated elbow at `time`.
   * The other palm steadies the bundle. A given sway rocks the hold at
   * `sway.period` seconds per cycle.
   *
   * Modeled on three.js `Object3D.attach`, which keeps the held body in the crook's frame.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The phases, instant, prop, crook and sway.
   * @returns The part or an affordance finding on `prop` when the prop
   *   needs a crook site.
   */
  export function cradle<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ICradle<Instant>,
  ): ReturnType<typeof prepareCustodyCradle<Instant>> {
    return prepareCustodyCradle(context, props);
  }

  /**
   * Send a loose prop from its displayed frame at the impact instant.
   *
   * The meeting itself is the caller's `AutoMovieMotionHumanReach.strike` or
   * `leg`. The part launches the prop and publishes the impact event if the
   * phases did not already publish it. It takes no hold or support. Use
   * `toss` for a held prop.
   *
   * Modeled on an impulse at a contact point (Bullet `btRigidBody::applyImpulse`).
   *
   * A velocity aim sets the initial velocity. Target and angle aims use
   * drag-free flight under standard gravity. Skill and seed change nothing.
   *
   * @param context The occurrence's context.
   * @param props The phases, prop, effector, instant and aim.
   * For a deflection, prepare the meeting beneath this part so the effector's
   * outward normal is read on its displayed impact pose. A `segment` names a
   * collider face at a share of the performer's own rig link.
   *
   * @returns The part or findings, including `affordance` on `prop` for a fixed,
   *   held, worn or mounted prop, `parameter` on `aim.seconds` for a target
   *   flight time that is not positive, `affordance` on `aim` for a target or
   *   angle aim with drag, or `reach` on `aim.elevation` when no launch at the
   *   requested angle reaches the target. A deflection requires restitution
   *   and an incoming flight moving into the effector at impact.
   *   With `contact: "sphere"`, the single sphere collider must also be
   *   tangent to the displayed effector within the `contact.point` tolerance.
   */
  export function strike<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IStrike<Instant>,
  ): ReturnType<typeof custodyStrike<Instant>> {
    return custodyStrike<Instant>(context, props);
  }

  /**
   * Bend a held, hinged pole between a tip planted on a target and the top
   * hand's grip, as a vaulting pole bends.
   *
   * Over the window the tip stays on `plant` and the pole runs through the top
   * hand, straight above it. Between them it takes the pinned elastica whose
   * chord is the tip-to-grip distance (Timoshenko and Gere 1961, section 2.7).
   * Each hinge turns by the curvature integrated over its dual domain (Bergou
   * et al. 2008, Discrete Elastic Rods, section 4.1).
   *
   * The part drives the hinges and keeps the prop's articulated tip planted
   * relative to the displayed top grip.
   *
   * Modeled on Discrete Elastic Rods (Bergou et al. 2008), as their reference implementation turns each hinge.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The phases, prop, plant, top hand and window.
   * @returns The bend or the finding for a prop with no hinges or a plant
   *   outside the pole's usable span.
   */
  export function bend<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IBendPole<Instant>,
  ): ReturnType<typeof prepareCustodyBend<Instant>> {
    return prepareCustodyBend(context, props);
  }

  /**
   * Take a prop from a partner who does not give it: the taker's grip closes at
   * `at` and the holder's hand opens at the same instant, so the prop has one
   * owner throughout.
   *
   * The partner's side is `cede`. Result: a part with the taker's grip and a
   * hold from `at`; an event `taken` at `at`.
   *
   * Modeled on three.js `Object3D.attach`, re-parenting the prop to the taker's hand at one instant.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The phases, prop, partner, hand, grip and instant.
   * @returns The part or findings when the partner does not hold the prop,
   *   the taking hand is occupied or the receiving grip cannot reach the site.
   */
  export function seize<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ISeize<Instant>,
  ): ReturnType<typeof custodySeize<Instant>> {
    return custodySeize<Instant>(context, props);
  }

  /**
   * Let a partner take a held prop: the holding hand opens at the instant the
   * partner's `seize` closes, read from the partner's placed plan.
   *
   * Result: a part releasing the hold at `at`; an event `released` at `at`.
   *
   * Modeled on three.js `Object3D.attach`, the prop leaving the holder's hand as the taker's closes.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The phases, prop, partner and instant.
   * @returns The part or findings, including `affordance` (axis `prop`) when no
   *   hand holds the prop: hold it first; `participant` (axis `to`) for a
   *   partner whose plan seizes nothing then: place its `seize` earlier.
   */
  export function cede<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ICede<Instant>,
  ): ReturnType<typeof custodyCede<Instant>> {
    return custodyCede<Instant>(context, props);
  }

  /**
   * Measure a prop's solid extent below a site's local XZ plane, in metres.
   *
   * The depth follows the site's local `-Y` axis. An empty prop or one
   * whose solids lie entirely on the positive side returns zero.
   *
   * @param context The occurrence's context.
   * @param props The prop and its site.
   * @returns The nonnegative depth in metres, or an `affordance` finding on
   * the missing site.
   */
  export function depth(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IDepth,
  ): ReturnType<typeof custodyDepth> {
    return custodyDepth(context, props);
  }

  /**
   * Keep several hands on one rigid prop as it follows an authored course.
   *
   * Give every performer the same path, aligned phase seconds and ordered
   * holders. Name each holder's subject explicitly when several people share
   * the prop. The first holder's performer publishes the one prop track. Each
   * act fits its own arms at the path and grip keys on the base supplied
   * beneath it. Place the publishing act before the other holders' acts.
   *
   * Path keys are stops joined at minimum jerk. Use a fixed world frame, a
   * stationary fixture or independent roots of placed performers.
   * `orientation: "upright"` aligns the prop's +Y to world up at every key,
   * keeping the position and applying the least rotation. The course holds
   * its first and last poses outside the keys through the grip windows.
   *
   * A hand with no `start` enters already holding its site. Give `start`
   * for a new grip and use a preceding reach if the hand must approach it.
   * Each hand keeps its own rigid offset and closed fingers through its grip
   * window. Each grip with no `end` publishes a continuing hold. The part
   * publishes contacts and slot claims, with no events. Skill and seed have
   * no effect.
   *
   * Follows Blender's Child Of fixed relative transform and Unreal Control
   * Rig's multi-effector setup, with the prop frame driving the hands.
   *
   * @param context The occurrence's context.
   * @param props The prop, its holders, its path and the path's frame.
   * @returns The acting performer's part or findings, including `parameter` for an empty or unordered
   *   path, an implicit subject in a multi-person list, a backwards or
   *   overlapping same-hand window, a gap in custody along the path, or a
   *   jump from the held entry pose. `participant` when this performer has no
   *   hand in the list. `affordance` for an unavailable prop, site or hand.
   *   `reach` when a hand cannot meet a grip key on its base.
   * A requested reach recourse adjusts the common base only when every grip
   * still admits its keys on that base.
   */
  export function share<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IShare<Instant>,
  ): ReturnType<typeof prepareCustodyShareResult<Instant>> {
    return prepareCustodyShareResult(context, props);
  }

  /**
   * Reads how far the trunk leans as a load is pushed, pulled or dragged by its
   * handles, as measured of people.
   *
   * Use it to pose a haul whose load is only known by its level. Where the
   * resistance is known in newtons, use `measurePush`, which balances it.
   *
   * The angles are Lett and McGill's (2006, Ergonomics 49:895, figure 9): the
   * peak torso angle relative to the hips of nine men against a cable stack at
   * three loads, the handle at the waist and at the shoulder, each the mean of
   * the two groups weighted by their sizes. A handle between the two takes the
   * angle in proportion, and one beyond keeps the nearer one's. A drag leans
   * as a push does, the hands' force pointing the way the body walks.
   *
   * Skill and seed change nothing. No refusal.
   *
   * @param measure The performer's measure, whose waist and shoulder the
   *   handles' height is read against.
   * @param props The way, the load's level and the handles' height.
   * @returns The trunk's incline from the vertical, degrees, positive forward.
   */
  export function haulLean(
    measure: Pick<IAutoMovieBodyMeasure, "waistHeight" | "shoulderHeight">,
    props: IAutoMovieMotionHumanCustody.IHaulLean,
  ): number {
    return custodyHaulLean(measure, props);
  }

  /**
   * Prepare a carrier's course, its handle grips and the lean against it.
   *
   * Use over a walking base and size its pace with `measurePush`. Bring the
   * hands to the handles by `start`, or name a `set` before it: the lean then
   * grows from the set to its full weight at `start`, and each hand travels
   * from where it stands to its handle over the same span, closing on the
   * handle of the leaned trunk (a sled's poles below the upright arm's reach).
   * Contact lasts to `release` or the act's end;
   * omitting `release` keeps the carrier with the first hand after the act.
   * Give ascending pose keys inside `start` to `end`, in `frame` or the world,
   * starting at the carrier's entry placement. A fixed prop's root can frame
   * those keys when the prop is proven stationary through the carrier's stop.
   * Without keys the course uses the carrier's entry offset on the base root.
   * The arms read the carrier's live root and the lean runs during travel.
   *
   * @param context The occurrence with its base prepared beneath the push.
   * @param props The carrier, its handles, the travel window and resistance.
   * @returns The carrier root track, arm and trunk tracks, and grip contacts,
   *   or findings for the same effort failures as
   *   `measurePush`, reversed windows, a `set` after `start` (`parameter` on
   *   `set`, with the start as its bound), unordered keys, or an unreachable
   *   grip.
   *   Wheel steering and roll need wheel geometry, as in Jolt
   *   `7f019b7` (`Jolt/Physics/Vehicle/WheeledVehicleController.cpp`).
   */
  export function push<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IPush<Instant>,
  ): ReturnType<typeof prepareCustodyPush<Instant>> {
    return prepareCustodyPush(context, props);
  }

  /**
   * Bind open palms to a stationary prop and lean against their force.
   *
   * Prepare the prop's material faces, the arm travel for the approach clock
   * and the load's trunk angle as `measurePush` estimates it. Place them over
   * a planted base with approach, bearing and return windows. Each exact palm
   * bears on the prop's site until release using `Bearing.bear`. The feet keep
   * their entered plants and the part writes only the person.
   *
   * @param context A standing entry with both feet planted.
   * @param props The fixed prop, palm sites, force and its direction.
   * @returns The aimed travel and placement command when the entry and
   * material admit the load. The placement result reports moving supports,
   * unordered instants and unreachable contacts.
   */
  export function press(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IPress,
  ): ReturnType<typeof custodyPress> {
    return custodyPress(context, props);
  }

  /**
   * Estimate handle force, trunk lean and walking speed on level ground.
   *
   * Force is stated or is the resistance coefficient times the loaded
   * carrier's weight. The estimate balances the moment at mean grip height
   * with equal force per hand and an effective body rise of one hip height.
   * Lean is in degrees, forward for a push or drag and backward for a pull.
   * A drag measures its named handle sites behind the entering body. Speed is
   * an upper staging pace in m/s, capped by the slow gait and a provisional
   * external power budget. The traction limit assumes 0.6 shoe-floor friction.
   *
   * @param context The occurrence at the carrier's entry placement.
   * @param props The carrier, one or two distinct hands, and the resistance.
   * @returns The effort in `value`, or the independent handle and resistance findings.
   */
  export function measurePush(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IMeasurePush,
  ): IAutoMovieResult<IAutoMovieMotionHumanCustodyPushed, IAutoMovieMotionError, null> {
    return custodyMeasurePush(context, props);
  }

  /**
   * Toss a held ball underhand with one hand and a stated release velocity.
   *
   * Name a fixed world frame for the ball's origin at release. The swing moves
   * forward and up through it below shoulder level. `back` starts the stroke's
   * symmetric swing about `time`. When absent, the swing on each side takes
   * half the shorter of the wind-up and recovery windows.
   *
   * The ball stays in its entry grip until release. The digits open from
   * `time` and the arm returns by `end`. The part emits `release` at `time`
   * and `recover` at `end`. `launch` takes over the ball's displayed frame
   * at the exact authored world velocity.
   *
   * @param context The occurrence's context.
   * @param props The prop, hand, world release frame, velocity and instants.
   * @returns The arm stroke, grip window, cues and ball launch, or
   *   `parameter` on unsupported styles,
   *   aims, hand counts, frames or clocks, `affordance` when the prop is outside
   *   the one-handed rigid ball domain, and `reach` when the stroke or release
   *   cannot reach its authored geometry.
   */
  export function toss<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IToss<Instant>,
  ): ReturnType<typeof custodyToss<Instant>> {
    return custodyToss<Instant>(context, props);
  }

  /**
   * Juggle props in a siteswap pattern with both hands: a cascade, a shower, or
   * any vanilla siteswap, for a stated number of throws.
   *
   * Use it for a whole juggling run. Use `toss` and
   * `AutoMovieMotionHumanIntercept.take` for one throw and its catch.
   *
   * Throws leave on the pattern's beats, on the parabola the height gives, and
   * are caught by the hand the pattern names. The hands carry each prop from its
   * catch to its next throw on a minimum-jerk path.
   *
   * Result: both arms and hands, a hold and a launch per throw, and the events
   * `throw<n>` and `catch<n>` from 1. It reports the default `reach.margin`.
   *
   * The balls must have a single spherical collider. Stage each in its
   * first throwing hand. Declare terminal drops if the final catches would
   * put more than one ball in a hand.
   *
   * Modeled on siteswap.js `src/schedulise.js` (MIT) at
   * 02aacd4564eaf3ab7b2ecbb70f490761cee7061a. The beat follows Shannon's
   * juggling theorem, `(F + D) H = (V + D) N`.
   *
   * @param context The occurrence's context.
   * @param props The pattern, its height and dwell, the props and the start.
   * @returns The part or findings, including `parameter` (axis `pattern`) for a
   *   siteswap that is invalid or collides: use one `measureJuggle` accepts.
   *   `parameter` (axis `props`) for a count other than the pattern's: pass that
   *   many. `affordance` (axis `props[i]`) for a prop not in its hand: take it
   *   first. `parameter` (axis `height`) for a height that leaves no vacant time
   *   in a hand, with the least height: throw higher.
   */
  export function juggle<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IJuggle<Instant>,
  ): ReturnType<typeof prepareCustodyJuggle<Instant>> {
    return prepareCustodyJuggle(context, props, ballistic);
  }

  /**
   * Read a juggling pattern's schedule without performing it: how many props it
   * needs, its beat, and each throw's hands, release, catch and height.
   *
   * Use it before `juggle` to size the phases and the props. Times count from the
   * first throw, seconds. Nothing moves, and skill and seed change nothing.
   *
   * Modeled on siteswap.js `src/validate.js` and `src/schedulise.js` (MIT) at
   * 02aacd4564eaf3ab7b2ecbb70f490761cee7061a.
   *
   * @param context The occurrence's context.
   * @param props The pattern, height, dwell, throws and drops.
   * @returns The schedule in `value`, or the independent input findings. `parameter` (axis `pattern`)
   *   for an invalid or colliding siteswap. `parameter` (axis `height`) for one
   *   that leaves no vacant time in a hand, with the least height.
   */
  export function measureJuggle(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IJugglePattern,
  ): IAutoMovieResult<IAutoMovieMotionHumanCustodyJuggled, IAutoMovieMotionError, null> {
    return measureCustodyJuggle(context, props);
  }

  /**
   * Read the walking speed a carried load leaves the performer: the speed whose
   * metabolic rate equals the unloaded walk's.
   *
   * Use it to set a walking command's speed for someone carrying a box, a child
   * or a pack. Use `measurePush` for a load on wheels.
   *
   * The result's `speed` is metres per second and `share` the part of the
   * unloaded speed kept. A load of 0 returns the speed as given. Skill and seed
   * change nothing.
   *
   * No open source answers it. The closed form is Pandolf, Givoni and Goldman
   * 1977, "Predicting energy expenditure with loads while standing or walking
   * very slowly", J Appl Physiol 43:577.
   *
   * @param context The occurrence's context.
   * @param props The load, the unloaded speed and the ground's grade.
   * @returns The loaded speed and the share of the unloaded one in `value`, or
   *   the independent pace findings. `parameter`
   *   (axis `load`) for a load the rate cannot carry while walking, with the
   *   greatest load.
   */
  export function pace(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IPace,
  ): IAutoMovieResult<IAutoMovieMotionHumanCustodyPaced, IAutoMovieMotionError, null> {
    return custodyPace(context, props);
  }

  /**
   * Which hand holds a prop as the action enters, and how: the hand, the prop's
   * frame in the hand's grip frame, and since when.
   *
   * Use it to choose the holding hand from the entry state instead of asking
   * the caller (a cloth beaten with whichever hand holds it).
   *
   * Inputs: `prop`, the prop's subject; `seconds`, the second the custody is
   * read, since the action's start. The entry's custody holds until a part of
   * this act ends it, so every second of the act before such a part reads the
   * same record.
   *
   * Result: the custody, or null when no hand holds the prop. `since` is 0: a
   * hold the action enters with began at or before its start.
   *
   * Refusals: `participant` (axis `side`) when the holding hand has no bone in
   * the body.
   *
   * Variation: none.
   *
   * @param context The occurrence's context.
   * @param props The prop and the second.
   * @returns The checked custody, with a null value when neither hand holds the prop.
   */
  export function held(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IHeld,
  ): ReturnType<typeof custodyHeld> {
    return custodyHeld(context, props);
  }

  /**
   * A prop's mass in kilograms: what its model declares, else the caller's
   * fallback, else 0.09 kg (a cup of tea).
   *
   * Use it to scale a load-dependent default, such as a hand-over's shared hold
   * (`handover.hold`), by passing the result as
   * `AutoMovieMotionHumanDefaults.value`'s `load`.
   *
   * Inputs: `prop`, the prop's subject; `fallback`, kilograms when the prop
   * declares no mass (0.09 when absent).
   *
   * An undeclared prop gives an affordance finding even when a fallback was supplied.
   *
   * @param context The occurrence's context.
   * @param props The prop and the fallback.
   * @returns The mass in kilograms or the missing prop.
   */
  export function mass(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IMass,
  ): ReturnType<typeof custodyMass> {
    return custodyMass(context, props);
  }

  /**
   * Keeps a held prop in its hands through a window, turned with the hand or
   * kept upright.
   *
   * Use it for an action that moves the body while the hands keep a prop (a
   * tray carried while walking, a cup kept level through a turn). To move the
   * prop itself along a path, use `move`; to set it down, `place`.
   *
   * Inputs: `phases` and `from`/`to`, the window; `prop`, the held prop;
   * `sides`, the holding hands, each of which must hold it as the action
   * enters; `orientation`, `hand` (the prop turns with the hand) or `upright`
   * (its own +Y kept on the world's up by the least turn of the wrist;
   * `hand` when absent).
   *
   * Result: a grip contact window per hand over the window, held without
   * claiming the hand's channel (the digits keep the grip the action entered
   * with unless another part of the act writes them, as a trigger's press
   * does), and a hold on each hand that continues past the action.
   *
   * Refusals: `affordance` (axis `prop`) when a hand does not hold the prop;
   * pick it up with that hand first.
   *
   * Variation: none.
   *
   * @param context The occurrence's context.
   * @param props The phases, the prop, the hands, the orientation and the
   *   window.
   * @returns The grip contacts and continuing holds or the findings on the
   *   hands that cannot retain the prop, in their authored order.
   */
  export function prepareCarry<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ICarry<Instant>,
  ): ReturnType<typeof prepareCustodyCarry<Instant>> {
    return prepareCustodyCarry(context, props);
  }

  /**
   * Set a held prop at a rest, wear or mount destination and release it.
   *
   * The prop's `via` site, or its origin, arrives at `time`. For a rest, the
   * bearing site meets the destination frame within the film's `SITE` bound
   * in metres and `attitude` degrees (`SITE_ATTITUDE` by default) at the
   * arrival and release keys. Author the destination at the bearing site,
   * including the offset to the bearing face if placing by the prop origin.
   *
   * The grip ends and finger opening starts at `holdEnd`, or at `time` when
   * omitted. A wear or mount takes custody then. The hand retracts by `end`.
   * The final approach travels `setback` metres along `approach` in the
   * destination frame. When omitted, it reads `place.setback` and extends
   * the default straight approach of a laid `wear` socket to clear the
   * part of the wearable that extends along that socket's inward `+Y`.
   *
   * @param context The occurrence's context.
   * @param props The prop, the hand, the destination and the instants.
   * @returns The reach, hand opening and custody transfer as one part, or
   *   findings for the held prop, timing, bond or target, including a rest
   *   outside its contact bounds.
   */
  export function place<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IPlace<Instant>,
  ): ReturnType<typeof custodyPlace<Instant>> {
    return custodyPlace<Instant>(context, props);
  }

  /**
   * Hands a held prop to another performer at a shared meeting, the giver's
   * half of a hand-over.
   *
   * Use it in the giver's law with the meeting both laws read
   * (`AutoMovieMotionHumanMeeting.share`); the receiver's law calls `receive`
   * on the same meeting. To set the prop down instead, use `place`.
   *
   * Inputs:
   *
   * - `phases`: the act's phases, which must name `contact` (the prop reaches the
   *   meeting), `release` (the giver lets go) and `end` (the hand is back);
   * - `prop`: the held prop, the giving hand's when absent;
   * - `side`: the giving hand;
   * - `meeting`: the shared meeting; this performer plays one of its roles;
   * - `outcome`: `transfer` (absent: the hand holds at the meeting through the
   *   shared hold and opens at `release`), `withdraw` (pulled back as soon as
   *   it arrives, keeping the prop) or `decline` (held through the shared hold
   *   and pulled back, keeping the prop);
   * - `orientation`: `upright` keeps the prop's +Y on the world's up on the way,
   *   its yaw free; `hand` when absent;
   * - `stages`: goals after the meeting, on the same trajectory.
   *
   * The giver opens only after the receiver's grip has closed at the meeting
   * and `handover.overlap` has passed, so both hands hold in between.
   *
   * Result: the arm's reach to the giver's contact frame
   * (`AutoMovieMotionHumanReach.arm`), a grip window to `release` (a transfer)
   * or through the action, and after it: in a transfer with no `stages`, the
   * emptied hand relaxing and the arm coming down to hang at the side (the
   * `hang` place) by `end`; with `stages`, those goals and then the arm back
   * on its entry angles; for `withdraw` and `decline`, the arm back on its
   * entry angles and a hold past the action. It reports
   * `handover.overlap`.
   *
   * Refusals: `affordance` (axis `prop`) when the hand holds nothing or another
   * prop; `participant` (axis `meeting`) when this performer plays no role of
   * the meeting; `parameter` (axis `phases`) when `release` falls less than
   * `handover.overlap` after the meeting's contact, which would open the
   * giver's hand before the receiver's grip holds, or the contact clock
   * disagrees with the meeting; `reach` as
   * `AutoMovieMotionHumanReach.arm`.
   *
   * Variation: through the reach's timing and any later goals. The offer
   * meets the given position exactly.
   *
   * Source: hand-over studies of giver release after receiver grasp (Chan et
   * al. 2012; Mason and MacKenzie 2005).
   *
   * @param context The occurrence's context.
   * @param props The prop, the hand, the meeting, the outcome and the stages
   *   after.
   * @returns The part.
   */
  export function give<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IGive<Instant>,
  ): ReturnType<typeof custodyGive<Instant>> {
    return custodyGive<Instant>(context, props);
  }

  /**
   * Takes a prop a partner hands over at a shared meeting, the receiver's half
   * of a hand-over: the hand grips the prop's free site at the receiver's
   * contact frame and takes custody as the digits close.
   *
   * Use it in the receiver's law with the same meeting the giver's `give`
   * reads. Place a moving giver before the receiver so the receiver can fit
   * the offered prop's displayed site at contact.
   *
   * Inputs: `phases`, which must name `contact` (the grip closes) and `end`;
   * `prop`, the prop handed over (absent: a mimed pass, the hand meeting the
   * frame with nothing in it); `site`, the prop's site the hand grips; `side`,
   * the receiving hand; `meeting`, the shared meeting; `outcome`, `transfer`
   * (absent), `withdraw` (the hand stops `place.setback` short and returns
   * empty) or `decline` (the hand stays where it is); `stages`, goals after the
   * take, such as the prop brought to the carrying posture (`{ type: "place",
   * name: "carry" }`).
   *
   * Result: in a transfer, `gripClosed` at contact, a grip continuing past the
   * action, and `taken` at the end. In a withdraw, the arm reaches short of
   * the frame and returns. In a decline, there is no motion.
   *
   * Refusals: `participant` (axis `meeting`) when this performer plays no role
   * of the meeting; `parameter` (axis `phases`) when the contact clock disagrees
   * with the meeting; `affordance` (axis `prop`, `site` or `side`) when the
   * prop has its own placement, the site is unavailable or the receiving hand
   * is occupied; the grip's and the reach's refusals.
   *
   * Variation: through the grip and the reach.
   *
   * @param context The occurrence's context.
   * @param props The prop, the site, the hand, the meeting, the outcome and the
   *   stages after.
   * @returns The part.
   */
  export function receive<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IReceive<Instant>,
  ): ReturnType<typeof custodyReceive<Instant>> {
    return custodyReceive<Instant>(context, props);
  }

  /**
   * Moves a held prop along authored poses with one hand or two: a long tool
   * swung through its stroke, an infant laid in a cradle hold, a loop lifted
   * over a head.
   *
   * Use it when the prop's own pose is what the act states and the hands
   * follow. To carry the prop wherever the body takes it, use `carry`; to
   * strike or point with a held tool's tip, use `AutoMovieMotionHumanReach.arm`
   * with a held effector.
   *
   * When several performers hold it, or no hand leads, use `share`.
   *
   * Inputs: `phases`; `prop`, held by the lead hand as the action enters;
   * `path`, the prop's poses (`pose`, in `frame`) at instants (`at`), in clock
   * order, joined as one minimum-jerk trajectory; `frame`, the frame target the
   * poses are in; `lead`, the hand that holds the prop rigidly; `support`, a
   * second hand on a live site of the prop (`site`) with the freedom it keeps
   * there (`freedom`: a cylinder with slide for a shaft), closing at `from`
   * (the first key when absent) and letting go at `to` (holding past the action
   * when absent), as a hand joins a mug's other grip and leaves again;
   * `orientation`, as in `carry`.
   *
   * Result: the lead arm's reach through every key with the held prop as the
   * effector, staying at the last one; the support hand's grip on its site,
   * closing at the first key; a grip window and a hold past the action for the
   * lead hand.
   *
   * Refusals: `affordance` (axis `prop`) when the lead hand does not hold the
   * prop; `parameter` (axis `path`) for an empty path; the reach's and the
   * grip's refusals for a key beyond either arm.
   *
   * The reach tries `recourse` in order and returns the body by `upright`
   * (the last key when absent). An empty ladder refuses a key beyond reach.
   *
   * Variation: through the reach.
   *
   * @param context The occurrence's context.
   * @param props The prop, the path, its frame, the hands and the orientation.
   * @returns The part.
   */
  export function move<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IMove<Instant>,
  ): ReturnType<typeof custodyMove<Instant>> {
    return custodyMove<Instant>(context, props);
  }

  /**
   * Let a named prop ride another prop's contact from an authored cue.
   *
   * Stage the two contacts together at the cue. The mounted prop keeps its
   * world pose at the change of custody and then follows the receiver.
   * Use `place` to set down a prop this performer's hand holds.
   *
   * @param context The occurrence providing both props.
   * @param props The two props, receiving contact and custody cue.
   * @returns The part that publishes the mount, or a finding for a self mount,
   * independently driven or held source, or absent receiving contact.
   */
  export function mount<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IMount<Instant>,
  ): ReturnType<typeof custodyMount<Instant>> {
    return custodyMount(context, props);
  }

  /**
   * Moves a held prop with or within its hand without putting it down: twisted
   * with the hand about one of the prop's axes, shifted in a still hand to the
   * grip another of its sites takes, rolled across the fingers, or passed to
   * the performer's other hand.
   *
   * Use it for a key turned in a lock, a cap unscrewed, a pen brought into a
   * writing grip, a coin walked across the hand, or a fork passed to the right
   * hand and turned tines up at the American switch. To pass a prop to another
   * performer, use `give` and `receive`; to set it down and take it again, use
   * `place` and `AutoMovieMotionHumanGrip.on`; for a second hand that joins a
   * held prop's other grip and leaves again while the first keeps it, use
   * `move` with a `support`.
   *
   * Inputs: `phases`, `from`, `to`, the window the move takes (a law states it,
   * about 0.6 s a quarter turn); `prop`, `side`, the held prop and its hand;
   * `move`, one of:
   *
   * - `twist`: `axis`, the prop's site whose +X is the axis line; `angle`,
   *   degrees, right-handed about +X; an exact turn keeps the axis line fixed
   *   while the hand and the prop rotate together by the requested angle;
   * - `shift`: `site`, the prop's site the hand ends holding; the prop moves in
   *   the still hand to where a grip of that site holds it, its origin on a
   *   straight line and its rotation along the shortest arc;
   * - `roll`: `site`, the prop's round site, which states its radius; the prop
   *   rolls without slipping from the forefinger's pad to the little finger's,
   *   turning about the palm's normal by that distance over the radius;
   * - `pass`: `site`, the prop's site the other hand grips (not one the giving
   *   hand holds); `turn`, degrees about that site's +X, right-handed, through
   *   which the giving hand turns the prop on the way (none when absent); the
   *   receiving hand closes on the site at `to`, both hands hold for
   *   `handover.overlap`, and then the giving hand's grip ends.
   *
   * A shift between fixed sites of a rigid prop uses minimum jerk over the
   * window. The digits keep their entry shape and the hold continues with
   * the offset the shift leaves. This is a rigid offset change in the frame
   * of the original grip, whose producer continues to carry the prop. The
   * shift starts with the displayed entry offset, then settles at the offset
   * a grasp of the target site takes. The settled offset rides the hand even
   * when a later arm part moves it.
   *
   * A shift keeps the arm still over the move window. The grip contact
   * carries the prop through the action and retains its settled offset without
   * claiming the digit channel. A pass instead gives the receiving hand's grip
   * (`AutoMovieMotionHumanGrip.on` with `take`), the giving hand's grip
   * window until the overlap ends, the giving arm's turn when one is
   * asked, and reports `handover.overlap`.
   *
   * Refusals: `affordance` (axis `prop`) when the hand does not hold the prop;
   * `parameter` (axis `to`) for a window that does not move forward; `reach`
   * (axis `move.angle`) for a twist beyond the forearm's whole
   * pronation-supination arc, 160 degrees (turn it in several regrips, the prop
   * held by what it is turned in between); `affordance` (axis `move.site`) for
   * a site of another entity, and (axis `move`) for a site the prop does not
   * declare; `parameter` (axis `move.site`) for a rolled site with no radius;
   * `reach` (axis `move.axis`) for a twist without a bounded arm path around
   * the axis; `affordance` (axis `move.site`) for a roll without its pad contact
   * path; `affordance` (axis `prop`) for a shift without a single holding hand
   * and rigid, fixed-site geometry. The range check on a twist is an outer
   * bound. The feasible turn about the authored axis also depends on the
   * opening wrist pose and on the arm path that keeps the axis fixed.
   *
   * For a pass, `affordance` (axis `move.site`) for a site the giving hand
   * holds (within half the hand's length of its grip), `affordance` (axis
   * `side`) when the other hand already holds something, and `parameter` (axis
   * `to`) when the overlap would outlast the action.
   *
   * Variation: none.
   *
   * Source: the forearm's arc, 80 degrees of pronation and 80 of supination
   * (American Academy of Orthopaedic Surgeons 1965); rolling without slipping.
   *
   * @param context The occurrence's context.
   * @param props The prop, the hand, the move and the window.
   * @returns The part.
   */
  export function regrip<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IRegrip<Instant>,
  ): ReturnType<typeof custodyRegrip<Instant>> {
    return custodyRegrip<Instant>(context, props);
  }

  /**
   * Launches a held prop into flight at an instant: a pass, a shot, a throw, a
   * bowl, a dribble's push.
   *
   * Use it at the release of a throwing or pushing act; the arm's own swing
   * comes from `AutoMovieMotionHumanReach.strike` or `arm`. To hand the prop to
   * a partner who takes it in hand, use `give`. A catcher takes the prop out of
   * its flight with `AutoMovieMotionHumanGrip.on` and `take`.
   *
   * Inputs: `phases` and `at`, the release instant; `prop`; `sides`, the
   * releasing hands, each holding the prop as the action enters, or from
   * `from`, the instant an earlier launch's rebound of the same act put it
   * back in them (a dribble's next push); `aim`, one of:
   *
   * - `target`: a frame target read at the arrival second, so a moving receiver
   *   is led, reached `seconds` after release (more than 0): the velocity is
   *   the parabola's through it, `v = (target − point − ½·g·t²) / t`;
   * - `angle`: a frame target read at the release second, reached when released
   *   `elevation` degrees above the horizontal: the speed is the closed form
   *   `v² = g·R² / (2·cos²θ·(R·tanθ − Δy))` over the horizontal distance R and
   *   the rise Δy (a basketball shot near 52°, Tran and Silverberg 2008);
   * - `speed`: a fixed world point reached at the given release speed. The
   *   flight binds the lower arc by default, or the high arc when selected,
   *   from the displayed release. The prop must fly without drag;
   * - `velocity`: the release velocity itself, world metres per second;
   * - `inherit`: keep the displayed grip's velocity at release and its spin
   *   for a nonspherical prop;
   * - `rebound`: a push that bounces the prop once on `surface` (the floor under
   *   the release point when absent, taken as level) and brings it back to
   *   where the releasing hand holds it at `at`, the surface returning the
   *   prop's own restitution of its vertical speed.
   *
   * The hand's pose at release comes from the parts beneath
   * (`AutoMovieMotionHumanAuthoring.over`). Aim a portable sphere by its centre
   * and other props by their frame origin. The launch record's point always
   * holds the prop's frame origin.
   *
   * Result: a grip window per hand from `from` (the start when absent) that
   * ends at the release, held without claiming the hand's channel, so a grip
   * or a hand shape of the same act writes the digits; the launch record; and
   * for a rebound each releasing hand's hold again from `at`.
   *
   * Refusals: `parameter` (axis `from`) when `from` is not before the
   * release; `affordance` (axis `prop`) when a hand does not hold the prop as
   * the action enters and no `from` is given, or
   * a rebounding prop declares no restitution; `parameter` (axis `aim.seconds`)
   * for a flight time that is not positive, and (axis `aim.at`) for a rebound
   * instant not after the release; `reach` (axis `aim.elevation`) when no
   * release speed at that angle reaches the target (raise the angle above the
   * line to the target), and (axis `aim.at`) when the release point or the hand
   * is not above the bouncing surface. A fixed-speed launch refuses
   * `parameter` (axis `aim.speed`) for a speed that is not positive and
   * `reach` (axis `target`) when that speed cannot reach the point. Flight
   * preparation refuses `parameter` (axis `aim`) with drag.
   *
   * Variation: a target or angle aim's arrival scatters within its `tolerance`
   * (metres the arrival may miss; `contact.touch` when absent): the endpoint
   * spread of the thrower's skill for the throw's distance and twice the
   * tolerance (`AutoMovieMotionHumanVariation.accuracy`), drawn once per
   * occurrence as a bounded offset (`AutoMovieMotionHumanVariation.offset`, key
   * `custody.release`) and reported in the part's variations; the feasibility
   * of an angle is judged on the nominal target. A speed, velocity or rebound
   * is exact. The release point follows the arm's swing, whose coordination
   * is the reach's.
   *
   * Source: projectile motion under uniform gravity; a frictionless bounce with
   * a coefficient of restitution.
   *
   * @param context The occurrence's context.
   * @param props The phases, the prop, the hands, the release instant and the
   *   aim.
   * @returns The release part or its custody and flight findings.
   */
  export function prepareLaunch<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ILaunch<Instant>,
  ): ReturnType<typeof custodyLaunch> {
    return custodyLaunch(context, props);
  }

  /**
   * Looses a prop that rests on a launcher the hand holds back (an arrow on a
   * drawn string, a dart in a blowpipe): at the instant the hand opens, the
   * prop leaves along its own line from one of its points to another, at the
   * launcher's speed plus the releasing hand's velocity.
   *
   * Use it for a prop the hand does not hold itself; a prop in hand is
   * `launch`'s. The speed is the launcher's (a bow's `launchSpeed` at the
   * string's travel), which the law reads from the launcher's archetype.
   *
   * Inputs: `phases` and `at`, the loosing instant; `prop`, the loosed prop;
   * `side`, the releasing hand; `from` and `to`, the prop's points whose line
   * it flies along; `speed`, metres per second along that line, not negative.
   *
   * Result: the launch record, read at `at` on the body the parts beneath
   * carry (`AutoMovieMotionHumanAuthoring.over`): the prop's own frame there,
   * and its velocity. It claims no channel.
   *
   * Refusals: `parameter` (axis `speed`) for a negative or non-finite speed;
   * `affordance` (axis `from` or `to`) for a point the prop does not declare.
   * No variation.
   *
   * Source: a free projectile leaving its launcher along its shaft.
   *
   * @param context The occurrence's context.
   * @param props The phases, the instant, the prop, the hand, its line and
   *   the speed.
   * @returns The part.
   */
  export function loose<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ILoose<Instant>,
  ): ReturnType<typeof custodyLoose<Instant>> {
    return custodyLoose<Instant>(context, props);
  }

  /**
   * Declares the held prop the act works with as a tool: its working point and
   * the line it works along, which later actions (a hammer's next strike, the
   * audit of a saw's stroke) read from the plan.
   *
   * Use it in a law whose held prop does the work at its tip or face (a hammer,
   * a pen, a saw, a screwdriver). To move the tip itself, aim a
   * `AutoMovieMotionHumanReach.arm` goal with a held effector at that site.
   *
   * Inputs: `prop`; `side`, the holding hand (the hand that holds the prop as
   * the action enters when absent); `tip`, the prop's site at the working
   * point; `from`, its site at the other end of the working line (none when
   * absent); `edge`, a site along a blade's cutting edge (none when absent).
   *
   * Result: the tool record, one per act. It claims no channel.
   *
   * Refusals: `affordance` (axis `prop`) when no hand, or not that hand, holds
   * the prop; `affordance` (axis `point`) for a site the prop does not declare.
   * No variation.
   *
   * @param context The occurrence's context.
   * @param props The prop, the hand and its working sites.
   * @returns The part.
   */
  export function tool(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.ITool,
  ): ReturnType<typeof custodyTool> {
    return custodyTool(context, props);
  }

  /**
   * What setting a prop down later asks of the grip taken now: the grip must
   * let the arm lay the prop at its resting attitude, or align the prop's own
   * socket with the receiving one.
   *
   * Use it as the body of a placing law's `demands`, from the same destination
   * the law's `place` uses, so the earlier pick-up chooses a grasp the
   * placement can finish (end-state comfort, Rosenbaum et al. 2001).
   *
   * Inputs: `ahead`, the look-ahead the vocabulary gives the law; `prop`,
   * `side`, the prop and the hand that will place it; `target`, the
   * destination; `via`, the prop's own socket laid on a mount.
   *
   * Result: the demands: one for a world rest at its attitude or a socket mount
   * through `via`, none otherwise, for another prop or hand, or for a receiver
   * an authored track moves (fitted when its placement starts).
   *
   * Refusals: `affordance` (axis `onto`) when a socket the mount names is
   * absent. No variation.
   *
   * @param ahead The look-ahead of the law that will set the prop down.
   * @param props The prop, the hand, the destination and the socket.
   * @returns The demands.
   */
  export function demands(
    ahead: IAutoMovieMotionHumanActionLaw.IAhead,
    props: IAutoMovieMotionHumanCustody.IDemands,
  ): readonly IAutoMovieMotionHumanActionLaw.IDemand[] {
    return custodyDemands(ahead, props);
  }
}
