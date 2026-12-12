import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPickUp,
  IAutoMovieMotionHumanReach,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareGripDrive } from "../internal/grip/gripDrive";
import { gripDriveTool } from "../internal/grip/gripDriveTool";
import { gripDuration } from "../internal/grip/gripDuration";
import { gripFreedom } from "../internal/grip/gripFreedom";
import { gripHandBack } from "../internal/grip/gripHandBack";
import { gripMeasureSlide } from "../internal/grip/gripMeasureSlide";
import { gripOn } from "../internal/grip/gripOn";
import { prepareGripOperate } from "../internal/grip/gripOperate";
import { prepareGripAt } from "../internal/grip/gripPrepareAt";
import { gripPrepareCylinder } from "../internal/grip/gripPrepareCylinder";
import { gripSoft } from "../internal/grip/gripSoft";
import { gripTogether } from "../internal/grip/gripTogether";
import { gripWidth } from "../internal/grip/gripWidth";
import { planGrip } from "../internal/grip/planGrip";
import { preparePickUp as preparePickupMotion } from "../internal/pickup/preparePickUp";

/**
 * A hand that grips a site: reaches it, closes the digits on it, moves it
 * through stages, and opens; the grip resolved at a second; the freedom a
 * gripped site leaves; the width across a grasp; and a gripping hand that
 * drives a mechanism.
 *
 * A site is any entity's: a prop's affordance, or a performer's touch site (a
 * partner's palm in a handshake), whose colliders the closure reads. The digits
 * close on the solid, never authored. With `take`, the closure stores the
 * custody offset inverse(hand)·prop, so the prop travels with the hand until
 * `AutoMovieMotionHumanCustody` hands it on, sets it down or regrips it. Every
 * grip claims its site for the hand (`IAutoMovieMotionSlot`).
 */
export namespace AutoMovieMotionHumanGrip {
  /** The site and hold of an open hand's dorsal contact. */
  export interface IHandBack<Instant extends string> {
    /** The phases that resolve the hold and return instants. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The hand that touches the body. */
    side: AutoMovieHumanSide;

    /** The performer's body site the hand rests on. */
    site: AutoMovieHumanoidRegion;

    /** When the hand arrives on the site. */
    contact: Instant;

    /** When the hand leaves the site. */
    release: Instant;

    /** When the arm and hand have returned to the underlying posture. */
    back: Instant;

    /** The angle about the site's +Y, in degrees. */
    turn: number;

    /** The elbow direction used while reaching the site. */
    elbow?: IAutoMovieMotionHumanReach.IArm<Instant>["elbow"];
  }

  /**
   * Rest the back of an open hand on the performer's own body.
   *
   * The arm fits the dorsal surface to the moving site at the authored angle,
   * claims the site as a grip, and returns after release. The public contact
   * uses film shares, and `grip` and `release` events use action seconds.
   *
   * @param context The performer and their underlying motion.
   * @param props The contacted site, hand, turn and named instants.
   * @returns The fitted arm, grip claim, events and dorsal contact window, or
   *   the findings from preparing the reach or claim.
   */
  export function handBack<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IHandBack<Instant>,
  ): ReturnType<typeof gripHandBack<Instant>> {
    return gripHandBack<Instant>(context, props);
  }

  /**
   * Prepare the reach, closure and optional upright lift of one prop.
   *
   * A grip added by the second hand steadies the prop. A rigid capsule whose
   * fingers miss the first grasp uses the calibrated wrist and digit trajectory.
   *
   * @param context The occurrence, including the prop, site, side and lift.
   * @returns The phases and prepared parts of the pickup.
   * @throws {Error} When the grip cannot be reached or
   *   closed, or the lift is negative or asked of the steadying hand.
   */
  export function preparePickUp(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUp.IParams>,
  ): ReturnType<typeof preparePickupMotion> {
    return preparePickupMotion(context, width, planGrip);
  }

  /**
   * Bind one hand's grip socket for a round handle whose world frame changes
   * during an action. The handle wraps along local +X and faces along local -Y.
   * The grip meets the centre, or the shoulder's closest point along the finite
   * bar when `slide` is supplied. The returned target retains roll about the
   * bar when the fitted wrist cannot match the requested rotation.
   *
   * Prepare once, then pass the handle's current centre and rotation for each
   * sample. This supplies wrist geometry for a limb goal. The caller chooses
   * its bend, digit closure and contact window.
   *
   * Refusals: none. Skill and seed change nothing.
   *
   * Source: the socket bound once and read on live transforms, as Godot's
   * `BoneAttachment3D` binds a bone; the slide's point as Godot's
   * `Geometry3D.get_closest_point_to_segment` projects onto a segment.
   *
   * @param body The performer's body with its anatomical grip socket.
   * @param side The holding hand.
   * @returns A reader for a live handle's world centre, rotation and optional
   *   slide.
   */
  export function prepareCylinder(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
  ): (
    centre: IAutoMovieVector3,
    orientation: IAutoMovieQuaternion,
    slide?: IAutoMovieMotionHumanGrip.ICylinderSlide,
  ) => IAutoMovieMotionHumanGrip.ICylinderTarget {
    return gripPrepareCylinder(body, side);
  }

  /**
   * A hand that reaches a site, closes on it at `at`, moves the held prop
   * through `stages`, and opens at `release`: a cup picked up, a door handle
   * taken, a partner's hand shaken, one's own wrist clasped.
   *
   * Use it for any hand that ends up holding something. For a hand that only
   * touches (a palm on a wall), use `AutoMovieMotionHumanReach.arm` with a
   * contact goal; for a prop the hand already holds,
   * `AutoMovieMotionHumanCustody`; for a hand that moves a mechanism it holds
   * (a knob turned, a door swung), `drive`.
   *
   * Inputs:
   *
   * - `target`: a prop's affordance (`entity` the prop, `site` its id), a
   *   partner's touch site (`entity` the partner, `site` a body region), or one
   *   of the performer's own regions (`entity` absent).
   * - `side`, the hand; `grip`, the grip kind (the affordance's own when absent,
   *   `power` on a body); `elbow`, as `AutoMovieMotionHumanReach.arm` takes
   *   it.
   * - `along`: on a round affordance with a declared length, where along it the
   *   hand takes it, 0 at its −X end and 1 at its +X end (the middle when
   *   absent); the hand's slide stays within the bar. `nearest` takes the
   *   point nearest the hand's shoulder at `from`, clamped to the bar's ends,
   *   as Godot's `Geometry3D.get_closest_point_to_segment` projects a point
   *   onto a segment (a hand taking a rail beside it).
   * - `use`: the later use the grasp is chosen for (a knife taken so its blade
   *   can cut, a hammer so its head can strike): among every turn about the
   *   handle and tilt about the approach, the grasp the arm reaches best whose
   *   grip also holds the tool presented ahead on the line of its use (grasps
   *   ranked by reachability, Miller et al. 2003). The hold records the use, so
   *   the next action reads it.
   * - `freedom`: what the closed hand may turn or slide on the site, in the
   *   closed hand's frame; the affordance's own (`freedom`) when absent, and
   *   `fixed` on a body.
   * - `beneath`: the act's base as the law builds it, which the reach's recourse
   *   judges the grasp's reach on (`IAutoMovieMotionHumanReach.IArm.beneath`);
   *   the entry posture when absent.
   * - `from`, the instant the arm leaves its entry (the action's start when
   *   absent); `at`, the instant the digits are closed on the site.
   * - `stages`: `AutoMovieMotionHumanReach.arm` stages in clock order. A stage
   *   timed before `at` moves the arm on its way to the grip (a ball the hand
   *   entered with, laid above a rim and let go before the hand takes the rim).
   *   After the closure, a goal stage whose effector is the gripped prop (`{
   *   type: "held", prop, site? }`) places that prop's point and the hand
   *   follows it rigidly through the grip just taken; the grasp is chosen where
   *   the arm also holds every such place on a fixed world frame. A first such
   *   stage that keeps the prop where it was closed on (a load phase) holds the
   *   grasp's own goal until its instant. A hand that enters holding another
   *   prop may grip once the act lets that prop go; the performance refuses a
   *   hand holding two props at once.
   * - `release`, the instant the hand opens (held past the action when absent);
   *   `back`, the instant the arm is back at its entry angles after the release
   *   (it stays where it let go when absent).
   * - `digits`: `close`, a nonempty list of distinct digits participating in
   *   the chosen grip kind. Other digits keep their underlying tracks.
   *   `open`, `clear` for a preshape planned clear of the part
   *   along the approach, or `closure` for the closure opening the hand from
   *   the arm's leaving, fitted to the reach (`clear` when absent).
   * - `arrive`: `moving` meets a movable prop at its displayed translation
   *   velocity and carries it to rest at the next goal. Without a next goal,
   *   braking uses the hold, release or action end and travels half the site's
   *   speed times that span. The prop may ride a moving support before closure.
   *   `still` comes to rest at the contact and is the default.
   * - `place`: where the prop is set down at the release, gripped and placed in
   *   one act (a hat lifted off and seated again, a garment taken from a peg
   *   and worn): the hand lays the prop's `via` site (its origin when absent)
   *   on the destination as its last stage, exactly as
   *   `AutoMovieMotionHumanCustody.place` does with `place.setback`'s straight
   *   last stretch, and the prop is worn, mounted or left at rest from the
   *   release.
   * - `take`: whether the prop travels with the hand past the action. A prop
   *   gripped with no `release` is taken unless `take` is false or the other
   *   hand holds it as the action enters (a supporting second hand; pass `take:
   *   true` to hand it over); a grip with a release, or on a body, is never
   *   taken.
   *
   * The arm reaches the grip as one planned trajectory
   * (`AutoMovieMotionHumanReach.arm`): the grip socket laid on the affordance
   * with the palm facing into the part along its approach and the wrapped axis
   * along the fingers, a body site met palm to site. The hand opens on the way
   * to the peak aperture for the grasped width (0.8 times the width plus 25 mm,
   * Smeets and Brenner 1999), peaking at the share of the transport the
   * defaults key `grip.preshapePeak` names (Jeannerod 1984), and the digits
   * close on the site's solids by `at` (`AutoMovieMotionHumanHand.close`, over
   * `grip.closure`, opening over `grip.open` at the release). A release leaves
   * from the displayed state, the site's velocity included, so the retraction
   * starts continuously.
   * A supporting grip on a rigid prop held by the opposite hand follows the
   * fitted carrying part when it is placed below this grip with `over`.
   *
   * Result: the arm's reach from `from` to `back` (or the action's end), the
   * digits' closure, and the preshape's digit tracks, each hand's its own, so
   * both hands may grip in one act; the events
   * `grip` at `at` and `release` at the release, beside the digits'
   * `gripClosed` and `gripOpen`; a `grip` claim of the site for the hand from
   * `at` to the release (past the action without one), carrying the prop for a
   * take; a grip contact window over the same span, which carries the prop in
   * the hand only where the act attaches it there (a take, a placement, or a
   * stage after the closure whose effector is the gripped prop) and otherwise
   * leaves it where it stands (`carries: false`: a door's handle, a rail, a
   * second hand bracing a prop the other carries), as MoveIt attaches an object
   * to a link only on an explicit attach; for a take, a hold of the prop from
   * `at` with the closed fingers; for a placement, the wear or mount record
   * from the release; and the defaults read.
   *
   * Variation: through the reach's aimed approach,
   * and on a prop's site the preshape's peak aperture, whose safety margin over
   * the grasped width is a novice's wider (`grip.aperture`, read through
   * `AutoMovieMotionHumanVariation.quantity` and reported in the part's
   * `variations`). The closure itself, and any refusal, is a function of the
   * site and the body.
   *
   * `offset` lays the palm beside a body site's point in its tangent plane.
   *
   * @param context The occurrence's context.
   * @param props The site, the hand, the instants, the stages and the options.
   * @returns The part.
   * @throws {Error} `reach` on `affordance` as `prepareAt`
   *   refuses a prop site (an affordance the prop does not declare, a prop with
   *   no solid, a grasp a digit would close inside); `parameter` on `take` for
   *   a take with a release or on a body: let the prop go through
   *   `AutoMovieMotionHumanCustody`, or grip without taking; `parameter` on
   *   `back` for a return with no release: release first; `parameter` on
   *   `place` for a placement with no release or of a body site: name the
   *   release, or grip a prop; `parameter` on `place.bond` for a tie on a prop
   *   that is not worn; the refusals of `AutoMovieMotionHumanCustody.place` for
   *   its destination; `parameter` on `stages[i].goal.effector` for a held line
   *   (`axis`) on the prop just gripped: lay the prop's point instead, or grip
   *   it in an earlier action; `parameter` on `use` for a use on a body site;
   *   `affordance` on `use` when no grasp the arm reaches also holds the tool
   *   presented for its use: grip another affordance or name another line; and
   *   `parameter` on `along` for a missing bar length or a share outside
   *   [0, 1], on `offset` for a prop site, on `digits.close` for a duplicate
   *   or incompatible digit, and
   *   on `arrive` for a fixture, an independently driven prop, or a site or
   *   stage that cannot supply a moving key;
   *   `reach` when no palm roll seats on the body site or the site velocity
   *   cannot join the fitted keys. Includes refusals of
   *   `AutoMovieMotionHumanReach.arm` and `AutoMovieMotionHumanHand.close`.
   * With `digits.close`, only the named digits get new tracks and hold
   * angles. Keeping two props in one hand across actions still requires
   * performance custody to represent both attachments.
   */
  export function on<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  ): ReturnType<typeof gripOn<Instant>> {
    return gripOn<Instant>(context, props);
  }

  /**
   * Closes both hands on distinct points of one prop handle, then releases them
   * together. Use it to brace a long handle with two hands while another
   * performer or the scene carries the prop. For two distinct sites, use one
   * {@link on} per site; for a prop carried by one hand, use `Custody.move` with
   * its optional `support`.
   *
   * `left` and `right` are shares from 0 at the handle's -X end to 1 at +X.
   * Their separation in metres must make room for one hand breadth. The hands
   * approach from `from` (action start when absent), close at `at` and open at
   * `release`. `back` returns the arms to their entry angles when given. The
   * grip kind follows the handle unless `grip` gives one.
   *
   * Returns two grip contacts, one `grip` event and one `release` event, and
   * one slot claim for the performer as a whole. Both hands let go together.
   * Seed and skill change neither point nor window. The grip's ordinary
   * preshape still follows its own skill range. Stage the handle where both
   * arms reach from the same base; this grip does not recruit body recourse.
   *
   * Refuses on `target` if the site has no length, and on `right` if the given
   * shares leave too little room between the hands. Use a longer handle or move
   * the hands apart. Each individual grip can also refuse if its arm cannot
   * reach it or the hand cannot wrap the handle.
   *
   * Source: each hand's grasp as `on` makes it (the closure of Miller and
   * Allen 2004, the preshape of Smeets and Brenner 1999).
   */
  export function together<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.ITogether<Instant>,
  ): ReturnType<typeof gripTogether<Instant>> {
    return gripTogether<Instant>(context, props);
  }

  /**
   * Prepares a hand holding a prop's affordance: where the wrist goes, how
   * the hand is turned, how its digits close, and what it may turn freely, read
   * from the prop's displayed frame at a second.
   *
   * Use it in a law or an owner that places the hand itself, or that needs the
   * grasp to judge it (a carry's hold, a shared carry's second hand, a
   * set-down's last frame). For a hand that also reaches, holds through stages
   * and lets go, use `on`, which reads this at every second. For only the
   * freedom, use `freedom`.
   *
   * Inputs:
   *
   * - `target`: the affordance, as a site on a prop (`entity` the prop's subject,
   *   `site` the affordance id).
   * - `side`: the gripping hand.
   * - `grip`: the grip kind; the affordance's own `grip` when absent.
   *
   * Result (`IAutoMovieMotionHumanGrip.IHeld`):
   *
   * - `goal`: the wrist where the grip socket lies on the affordance point, the
   *   palm facing into the part along its approach and the wrapped axis along
   *   the fingers (the affordance kinds' frame convention). The contact is the
   *   grasped part's centre in the hand's rest frame, and the freedom is
   *   `freedom`'s. The elbow hint hangs a forearm's length below the wrist, so
   *   the arm planner bends the elbow down unless the law gives its own hint.
   * - `closure`: the digits closed on the prop's solids at that grasp by
   *   `AutoMovieMotionHumanHand.closed` (proximal to distal until each phalanx
   *   first touches, Miller and Allen 2004; the fingers before the thumb in a
   *   power grip, Napier 1956). Every gap is at least 0.
   * - `aperture`: the grasped width, metres, the opening the hand preshapes to on
   *   the way (Jeannerod 1984).
   * - `line`: for a grip whose freedom turns about the part's axis (a round bar
   *   or handle in a power or hook grip), that axis through the contact, in the
   *   hand's rest frame. None otherwise.
   * - `candidates`: absent. The grip asked is resolved as it is.
   *
   * Skill and seed change nothing: the grasp is a function of the prop's frame
   * and the body.
   *
   * @param context The occurrence's context.
   * @param props The site, the hand and the grip kind.
   * @returns The reader, at `t` seconds since the action's start, the instant
   *   the prop's frame is read at, or an authored finding. The reader returns
   *   the resolved grip or a `reach` finding on `affordance`.
   *   for a site that names no prop, give the prop's subject as
   *   `target.entity`; for a prop that declares no such affordance, name one it
   *   declares; for a prop with no collider shapes, give the prop its shapes;
   *   and for a grasp where a closing digit would end inside the part, choose
   *   another grip kind or affordance.
   */
  export function prepareAt(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<IAutoMovieMotionHumanGrip.IAt, "target" | "side" | "grip">,
  ): ReturnType<typeof prepareGripAt> {
    return prepareGripAt(context, props);
  }

  /**
   * The turns, and slides, a hand gripping a prop's affordance may take without
   * breaking its hold, read from the affordance alone.
   *
   * Use it to put the freedom on a goal of your own
   * (`IAutoMovieHumanLimbGoal.freedom`) when a law places the hand itself
   * rather than through `on`, which already applies it. To declare a freedom
   * the affordance does not imply (a palm on a ball, a phone on the ear), write
   * the `IAutoMovieMotionContactFreedom` directly.
   *
   * Inputs:
   *
   * - `target`: the affordance, as a site on a prop (`entity` the prop's subject,
   *   `site` the affordance id).
   * - `side`: the gripping hand.
   * - `grip`: the grip kind; the affordance's own `grip` when absent.
   *
   * Result, by the affordance and the grip:
   *
   * - A round section (`symmetry: "round"`) in a `power` grip: a `cylinder` about
   *   the affordance's +X, carried into the closed hand's frame. With a
   *   declared `length`, it slides along the bar by half of the length less the
   *   hand's breadth each way. Without one, it holds its place on the bar;
   * - A round section in a `hook` grip: a `hook` about +X. The bar may lie up to
   *   45 degrees off square across the fingers, about the palm's normal;
   * - A `surface`, `ledge` or `stack-top` with no grip kind of its own, under a
   *   flat palm: a `slab` free to spin the whole way round about the palm's
   *   normal;
   * - Anything else: `fixed`.
   *
   * Directions are in the hand's rest frame, as the goal reads them. The result
   * does not depend on the second, since the hand and the affordance turn
   * together. Skill and seed change nothing.
   *
   * The hook's diagonal follows rowing coaching practice (row2k, "The Grip";
   * British Rowing, "Get a grip", 2011): a sculler's forearm meets the handle
   * at about 40 to 45 degrees at the catch, with the fingers hooked and the
   * wrist flat.
   *
   * @param context The occurrence's context.
   * @param props The site, the hand and the grip kind.
   * @returns The freedom in the hand's rest frame, or the finding when the
   * site names no prop or the prop declares no such affordance.
   */
  export function freedom(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.IFreedom,
  ): ReturnType<typeof gripFreedom> {
    return gripFreedom(context, props);
  }

  /**
   * The width across a grasp, metres: what an aimed approach to the grasp must
   * hit (`IAutoMovieMotionHumanPhasesAimed.target`), so the phases time the
   * reach by Fitts's law without the law measuring anything.
   *
   * Use it to size a reach-to-grasp phase before `on`. For a touch with no
   * grasp, give the aimed phase the contact tolerance instead.
   *
   * Inputs: `target`, a prop's affordance as a site (`entity` the prop, `site`
   * the affordance id); `side`, the hand; `grip`, the grip kind (the
   * affordance's own when absent).
   *
   * Result: for a prop with solids, the width of the grasped part across the
   * grip, read from its colliders at the action's start; for a prop with no
   * solids whose affordance is a mechanism, that mechanism's defaults key:
   * `grip.width.button` (a button, a trigger, a pedal), `grip.width.knob` (a
   * knob, a crank, a wheel), `grip.width.slider` or `grip.width.hinge`. Skill
   * and seed change nothing.
   *
   * @param context The occurrence's context.
   * @param props The target, the hand and the grip kind.
   * @returns The width in metres or the finding for the prop's missing site,
   * material geometry or mechanism.
   */
  export function width(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.IWidth,
  ): ReturnType<typeof gripWidth> {
    return gripWidth(context, props);
  }

  /**
   * Measure a staged slider's remaining stroke to rest or its forward stop.
   *
   * The named slider must move declared parts over a positive travel. Read its
   * current coordinate at the occurrence offset with the same coupling rules
   * as {@link drive}. Zero travel is valid when the slider is already there.
   *
   * @param context The staged prop reader and the action's first film second.
   * @param props The prop, slider, endpoint and input to name in a refusal.
   * @returns Signed drive travel and unsigned timing distance, in metres.
   * The result reports `affordance` on `axis` for an incompatible slider or
   * `parameter` on `kind` for invalid joint state.
   * @throws {Error} When the occurrence cannot read the prop.
   * @see https://box2d.org/doc_version_2_4/classb2_prismatic_joint.html
   */
  export function measureSlide(
    context: Parameters<typeof gripMeasureSlide>[0],
    props: IAutoMovieMotionHumanGrip.IMeasureSlide,
  ): ReturnType<typeof gripMeasureSlide> {
    return gripMeasureSlide(context, props);
  }

  /**
   * A gripping hand that drives a mechanism: pressed along the target's +Y,
   * turned about it, slid along it, or swung about a hinge line; and, when the
   * target resolves to a joint, that joint's travel on `profile`
   * (`IAutoMovieMotionDrive`), the hand holding the moving site.
   *
   * A turned knob is turned centred in the forearm's pronation range (Magermans
   * et al. 2005); a lid's knob, its axis within 45 degrees of vertical, is
   * taken from above; a crank's knob spins free on its pin while the hand
   * orbits with its attitude kept.
   *
   * Use it for a button pushed, a knob or a key turned, a drawer pulled, a door
   * or a lid swung: a hand that moves what it holds along the one path the
   * mechanism allows. For a hand that takes a prop and moves it freely, use
   * `on` with stages; for a joint no hand touches (a door swinging on after the
   * hand lets go), the prop's own law drives it.
   *
   * Inputs:
   *
   * - `target`: what is operated, any frame target; a prop's site whose
   *   articulation (`IAutoMovieAffordance`'s button, knob, slider, hinge and
   *   their kin) the move drives, or any other frame the hand moves alone.
   * - `effector`: the hand surface that operates it, a digit's tip for a button,
   *   the grip for a handle; the hand is `effector.side`.
   * - `mechanism`: `press`, pushed in against the target's +Y by `travel` metres
   *   (the articulation's own `travel` when absent); `turn`, turned
   *   right-handed about the target's +Y by `angle` degrees; `slide`, moved
   *   along the target's +X by `travel` metres; `swing`, swung right-handed
   *   about the hinge frame's +Y line by `angle` degrees, the hinge the prop's
   *   own hinge articulation when `hinge` is absent.
   * - `profile`: a minimum-jerk swing of a fixed prop's independent hinge.
   *   Its degrees are relative to the hinge's travel at contact. The profile
   *   starts from zero within the contact window, and its `to` sets the
   *   displacement. Without it the mechanism supplies the stroke amount.
   * - `from`, the instant the arm leaves its entry (the action's start when
   *   absent); `at`, the instant the hand is on the target; `until`, the
   *   instant the move ends (the action's end when absent); `to`, the instant
   *   the arm is back at its entry angles (it stays when absent).
   *
   * On a site that rides a prop's articulation, the articulation's travel
   * moves the site and the hand holds it, read live at every second
   * (`AutoMovieMotionHumanReach.arm` with a `live` goal), so the hand stays on
   * the moving part exactly whatever line or arc the articulation takes. On any
   * other target the hand moves alone: a press goes in against the target's
   * +Y and a slide along its +X, on the straight minimum-jerk path between the
   * hand's goal at `at` and its goal moved by the whole amount at `until`.
   * A free turn keys the hand on a stationary world frame and its final turn
   * about that frame's +Y. A grip surface closes the digits on a site from `at`
   * (`AutoMovieMotionHumanHand.close`), opening at `until` when the arm
   * returns.
   *
   * Result: the arm's reach from `from` to `to` (or the action's end); for a
   * grip on a site, the digits' closure and a `grip` claim of the site for the
   * hand over the move. A grip driving an articulation without a profile marks
   * contact on the moving site from `at` to `until` without carrying the prop.
   * A prop's articulation gets a drive whose travel is
   * the articulation's state at the action's start plus the move's travel on a
   * minimum-jerk move from `at` to `until`. The drive retains both exact
   * stops and holds the final value after `until`. The events are `drive`
   * at `at` and `driven` at `until`.
   *
   * Variation: through the reach; the move itself is the mechanism's.
   *
   * @param context The occurrence's context.
   * @param props The target, the hand surface, the mechanism, the profile and
   *   the instants.
   * @returns The part or findings, including `parameter` on `at` or `to` for
   *   instants out of clock order, and on `until` for one not after `at`: name
   *   them in order; `parameter` on `mechanism.travel` for a press with no
   *   travel where the target's articulation states none: give the travel;
   *   `parameter` on `mechanism` for a move past the articulation's range, its
   *   feasible range named: move it less; and the refusals of
   *   `AutoMovieMotionHumanReach.arm` and `AutoMovieMotionHumanHand.close`.
   *   A profiled swing needs a gripped handle riding a single fixed hinge.
   *   A free swing requires a target that rides a hinge. A free turn needs a
   *   world frame and accepts less than a half-turn in either direction.
   */
  export function drive<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.IDrive<Instant>,
  ): ReturnType<typeof prepareGripDrive<Instant>> {
    return prepareGripDrive(context, props);
  }

  /**
   * Turn an angular joint with the mating site of a tool already in the hand.
   *
   * The matching material frames coincide while seated. A single angular
   * profile drives the receiver and supplies the live wrench goal. The same
   * entered hand carries the tool from approach through withdrawal.
   *
   * @param context The held tool and receiving mechanism.
   * @param props The mating sites, phases, signed angle and axial clearance.
   * @returns The fitted arm, continued tool custody and receiving drive, or
   *   findings for a missing grip or joint, an out-of-range turn, an invalid
   *   window or an unreachable mating frame.
   */
  export function driveTool<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.IToolDrive<Instant>,
  ): ReturnType<typeof gripDriveTool> {
    return gripDriveTool(context, props);
  }

  /**
   * Prepares a complete reach, operation and release with one operating hand.
   *
   * Use it for the stock approach and return around a button, knob, slider or
   * hinge stroke. Use {@link drive} to put a mechanism on an act's own clock.
   * For insertion, the held tool follows the socket's axis. A deep insertion
   * regrips when the holding hand would meet the socket's mouth.
   *
   * Use the target, travel and hinge conventions in
   * `IAutoMovieMotionHumanOperate.IParams`. Travels are in metres, turns and
   * swings in degrees. An omitted button travel is 5 mm. The right hand
   * operates unless `hand` is given. A standalone operation can lean to reach
   * its target. Over a carrier, the carrier keeps its trunk. `manner` scales
   * the phrase timing without changing the mechanism's travel or contacts. When
   * `manner.variation` is positive, skill and seed vary that timing.
   *
   * The plan includes `ready`, `strokeStart`, `stroke`, `strokeEnd` and `relax`
   * for a one-hand stroke. A driven articulation stays at its final travel
   * after release. A deep insertion reports its own regrip events. The stock
   * approach uses the aimed movement time of McIntosh et al. (2018). Knob turns
   * are centred in the forearm's pronation range (Magermans et al. 2005).
   *
   * @param context The occurrence's entering body and placed entities.
   * @param props The mechanism, hand and manner, with optional balance.
   * @returns The part: the body's motion read by time, its events and contacts, and
   *   the driven articulation's travel, or `affordance` on `kind` for a swing
   *   without a hinge. Name its hinge point or a handle that rides a hinge.
   *   `reach` on `target` when the mechanism exceeds the arm's supported lean,
   *   or on `at` when the carrier keeps a needed lean. Move nearer first or
   *   operate without the carrier. `parameter` on `mechanism.depth` when
   *   neither the insertion nor the socket gives a depth. Supply one or use a
   *   socket that declares it.
   */
  export function operate(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanOperate.IParams,
  ): ReturnType<typeof prepareGripOperate> {
    return prepareGripOperate(context, props);
  }

  /**
   * How long a mechanism's drive takes, seconds: the phase a law gives the move
   * between `drive`'s `at` and `until`, read without arithmetic.
   *
   * Use it to size that phase in `AutoMovieMotionHumanPhases.sequence`. A law
   * that times the move itself (to music, to a partner) states its own length
   * instead.
   *
   * Inputs: `mechanism`, the drive's mechanism. Result: the defaults key of its
   * kind, `drive.press`, `drive.turn`, `drive.slide` or `drive.swing`, whatever
   * its travel or angle. Refusals: none. Skill and seed change nothing.
   *
   * @param context The occurrence's context.
   * @param props The mechanism.
   * @returns Seconds.
   */
  export function duration(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.IDuration,
  ): number {
    return gripDuration(context, props);
  }

  /**
   * A hand gathering a soft prop: the fingers close into the cloth wherever
   * another part brings the hand, hold it, and let go.
   *
   * Use it for a cover drawn up over a body, a towel pulled off a rail, a
   * curtain drawn: a soft prop with no rigid site to grasp, whose nearest
   * particle binds to the hand while the grip lasts. Name `particle` to take a
   * particular free material point that the displayed socket reaches. A trace
   * of `AutoMovieMotionHumanReach.arm` moves the hand; for a rigid site the
   * digits close on, use `on`.
   *
   * Inputs: `prop`, the soft prop's subject; `side`, the hand; `from`, the
   * instant the fingers start to close (`at` when absent), so a hand brought
   * down onto cloth over a body arrives gathered; `at`, the instant the fingers
   * are closed in the cloth; `until`, the instant they let go.
   *
   * Result: the hand's fist as `AutoMovieMotionHumanHand.shape` prepares it
   * from `from` to `until`, rising over the window's first tenth and falling
   * over its last; a `grip` contact window on the prop over the same span, by
   * which the soft prop binds the chosen or nearest particle when the grip
   * closes. No event, slot claim or default: a soft prop has no rigid site
   * to claim. Skill and seed change nothing.
   *
   * Source: the fist as `AutoMovieMotionHumanHand.shape` writes it; the
   * binding as MoveIt attaches an object to a link only on an explicit attach
   * (`AttachedCollisionObject`).
   *
   * @param context The occurrence's context.
   * @param props The phases, the hand, the prop and the window.
     * @returns The part or `parameter` on `until` when it does
   *   not come after `at`, and on `at` when `from` comes after it: name the
   *   instants in order. A material grip requires a soft prop. Performance
   *   preparation refuses an unavailable particle or one outside the contact bound.
   */
  export function soft<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanGrip.ISoft<Instant>,
  ): ReturnType<typeof gripSoft> {
    return gripSoft<Instant>(context, props);
  }
}
