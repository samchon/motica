import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanPlaceOverHead,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMoviePose,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../internal/action-channels/HUMAN_CHANNEL_ORDER";
import { placeHumanActionResult } from "../internal/action-preparation/placeHumanActionResult";
import { noHumanMotionValue } from "../internal/human-refusal-diagnostics/noHumanMotionValue";
import { prepareHumanPlan } from "../internal/action-preparation/prepareHumanPlan";
import { prepareHumanReachThread } from "../internal/action-preparation/prepareHumanReachThread";
import type { HumanOverHeadInput } from "../internal/apparel/overhead/HumanOverHeadInput";
import type { HumanThreadInput } from "../internal/apparel/overhead/HumanThreadInput";
import { measureHumanReachOverHead } from "../internal/apparel/overhead/measureHumanReachOverHead";
import { measureHumanReachThread } from "../internal/apparel/overhead/measureHumanReachThread";
import { measureHumanThreadOpening } from "../internal/apparel/overhead/measureHumanThreadOpening";
import { prepareHumanReachOverHead } from "../internal/apparel/overhead/prepareHumanReachOverHead";
import {
  prepareHumanArmAnglesAngles,
} from "../internal/arm-placement/prepareHumanArmAnglesAngles";
import { prepareHumanOpenPalmReturn } from "../internal/arm-targeting/prepareHumanOpenPalmReturn";
import { prepareHumanReachFace } from "../internal/held-prop/prepareHumanReachFace";
import { handToFace } from "../internal/held-prop/handToFace";
import type {
  IHumanReachMeasuring as IMeasuring,
} from "../internal/reach-placement/IHumanReachMeasuring";
import {
  prepareHumanReachMeasurement,
} from "../internal/reach-placement/prepareHumanReachMeasurement";
import {
  prepareHumanReachMeasurementFrame,
} from "../internal/reach-placement/prepareHumanReachMeasurementFrame";
import {
  prepareHumanReachPointMeasurement,
} from "../internal/reach-placement/prepareHumanReachPointMeasurement";
import {
  prepareHumanTracedArmTrajectory,
} from "../internal/reach-placement/prepareHumanTracedArmTrajectory";
import { reachArm } from "../internal/reach/reachArm";
import { reachBoth } from "../internal/reach/reachBoth";
import { reachLeg } from "../internal/reach/reachLeg";
import { prepareHumanReachAnkleCross } from "../internal/reach-placement/prepareHumanReachAnkleCross";
import { reachMeet } from "../internal/reach/reachMeet";
import { reachPoint } from "../internal/reach/reachPoint";
import { reachPrepareArm } from "../internal/reach/reachPrepareArm";
import { reachRedirect } from "../internal/reach/reachRedirect";
import { reachSide } from "../internal/reach/reachSide";
import { reachStrike } from "../internal/reach/reachStrike";
import { reachWrap } from "../internal/reach/reachWrap";

/**
 * Moves a limb through goals, strokes and paths as one planned trajectory,
 * strikes at speed, redirects a reach, and measures a target against a limb's
 * reach.
 *
 * A goal stage is read as the end joint's goal at every second: the target
 * frame read live (a performer, the performer's own body) or once at the
 * stage's arrival (anything else), composed with the goal's offset, opposed to
 * the effector for a contact, with the hand surface, the held prop's point or
 * the sole point laid on it. Consecutive stages are joined by the minimum-jerk
 * blend of their goals (Flash and Hogan 1985), so the end joint arrives at and
 * leaves every held goal at rest and the rate matches at every join; a
 * `setback` and a `retreat` add a straight stretch along the approach before
 * the arrival and after the leave, timed as a daily reach at its peak speed
 * covers that stretch. An arm's whole trajectory, from its entry angles through the
 * stages and back, is planned as one smooth trajectory that keeps the arm clear
 * of the body. The middle joint bends to the side its `elbow` or `knee` asks;
 * an elbow left unnamed takes the place of least strain.
 *
 * Variation: each aimed move into a goal progresses as the performer's
 * submovements toward it (Meyer et al. 1988;
 * `AutoMovieMotionHumanVariation.submovements`, keyed `reach.<effector>`, the
 * goal's width its positional tolerance along the move, else the default
 * `contact.point` ball), and a goal with a positional tolerance takes an
 * instance draw of the performer's endpoint scatter along the move
 * (`AutoMovieMotionHumanVariation.accuracy`), its spread shrunk to fit inside
 * that tolerance (`AutoMovieMotionHumanVariation.offset`). A goal stage marked
 * `touch` draws no scatter: it is met exactly at its instant, the arm planner
 * holding the site there to the touch's precision
 * (`IAutoMovieHumanLimbGoal.touch`), so two hands that meet at one shared
 * contact meet each other. Every goal is judged on its nominal place, so no
 * refusal depends on the seed, and the part reports each reading in
 * `variations`.
 *
 * A goal beyond the limb within its margin climbs the `recourse` ladder, each
 * rung tried in order where it can close the gap; a lean joins the trunk's
 * one lean of the arm's goals (`AutoMovieMotionHumanTrunk.within`). A goal on
 * the performer's own segment rides that segment, so it climbs no ladder.
 *
 * Use `arm` or `both` for any hand or arm movement to a place, `leg` for a foot
 * or knee placed off the ground, `strike` for a blow at speed and `prepareMeasure` to
 * time or admit a reach before planning it. A hand that holds an object takes
 * its grip from `AutoMovieMotionHumanGrip` and keeps it with
 * `AutoMovieMotionHumanCustody`; a foot that bears weight is planted with
 * `AutoMovieMotionHumanFoot`; a hand shape alone, with no arm movement, is
 * `AutoMovieMotionHumanHand`.
 *
 * The example lays the right palm flat on a tabletop point for a second and
 * returns the arm to rest, leaning the trunk if the point is beyond the arm.
 *
 * @example
 *   const target: IAutoMovieMotionFrameTarget = {
 *     type: "world",
 *     transform: {
 *       position: { x: 0.1, y: 0.75, z: 0.45 },
 *       rotation: { x: 0, y: 0, z: 0, w: 1 },
 *     },
 *   };
 *   const measured = AutoMovieMotionHumanReach.prepareMeasure(context, {
 *     limb: "rightArm", side: "right", target,
 *   })(0);
 *   if (!measured.success) return measured;
 *   const phases = AutoMovieMotionHumanPhases.of(context, {
 *     approach: {
 *       type: "transport",
 *       reach: measured.value.travel,
 *     },
 *     hold: 1,
 *   });
 *   const palm = AutoMovieMotionHumanReach.arm(context, {
 *     phases,
 *     side: "right",
 *     stages: [
 *       {
 *         type: "goal",
 *         goal: {
 *           effector: { type: "hand", side: "right", surface: "palm" },
 *           target,
 *           align: "contact",
 *         },
 *         start: "contact",
 *         end: "release",
 *       },
 *     ],
 *     start: "start",
 *     back: "end",
 *     recourse: ["lean"],
 *   });
 */
export namespace AutoMovieMotionHumanReach {
  /**
   * Plan a law's own arm goal as one admitted trajectory of the arm: the reach from
   * its rest to the goal, the hold on the goal, and the return.
   *
   * Use it for a plan whose posture writes an arm goal that moves or turns at
   * every second, such as a hand riding a board's rail: fitted second by
   * second alone, two nearly tied arm solutions can trade places between
   * frames and the arm pops, and nothing admits the arm against the body. Here
   * the plan's goal is read at the span's instants and the arm is laid once:
   * the reach from `rest` to the goal at `span.ready`, the hold on the plan's
   * goal to `span.relax`, the return by `span.end`, admitted against the
   * body's colliders and the arm's speed limits or optimised clear. For a goal
   * on a frame target, compose `arm` instead, which plans the same trajectory from
   * the target.
   *
   * Inputs: `plan`, the law's plan, whose posture writes the arm's goal at
   * every second the trajectory reads; `side`, the arm; `span`, the trajectory's
   * instants, seconds since the plan's start; `rest`, the arm's angles the
   * trajectory leaves from, the arm as the action is entered when absent;
   * `transports`, later trajectories of the same arm, each leaving from where the
   * one before ends, none when absent; `after`, what the arm does after its
   * span, the plan's goal again (`goal`, the default) or the angles its trajectory
   * ended with (`angles`), carried by the body, for a hand holding what it
   * lifted while the body straightens.
   *
   * Result: the plan, its posture with the arm's trajectory in place of the arm's
   * goal; the plan's body, other limbs, digits, events, contacts and holds are
   * its own. Skill and seed change nothing here.
   *
   * Modeled on MoveIt `computeCartesianPath`, which plans one admitted path through a goal's waypoints.
   *
   * @param context The action's context.
   * @param props The plan, the arm, its span and its rest.
   * @returns The plan with the arm traced, or the input part and a `reach`
   *   finding when no trajectory of the arm holds the goal with the body clear, and `reach` (axis
   *   `duration`) when the trajectory moves faster than the arm's pace allows; give
   *   the goal a place the arm reaches with the body clear, or more time.
   */
  export function trajectory(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.ITracedGoal,
  ): ReturnType<typeof prepareHumanTracedArmTrajectory> {
    return prepareHumanTracedArmTrajectory(context, props);
  }

  /**
   * Bring both hands to a shared site in front of the body.
   *
   * Read the site once at `times.contact`. Use its +Y as up and its +Z as
   * forward. `palms` brings the palms together, `fingertips` meets the
   * index tips, and `clasp` lays the right palm on the left hand's back.
   *
   * The part records contact until `times.release`, or the action end when
   * omitted. An explicit release starts the return to the underlying pose.
   * The arms fit at keys using the body's natural elbow poles. Skill and
   * seed have no effect once the phases and site are given.
   *
   * Uses the shared two-bone limb track, modeled on Unity Animation Rigging's
   * Two Bone IK Constraint. Reports `contact.touch` and `reach.margin`.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, site and contact.
   * @returns The part, or a `reach` finding (axis `site`) when an arm
   *   cannot place its surface within the contact bound. `parameter` (axis
   *   `times`) for a release at or before contact. `affordance` (axis
   *   `contact`) when a hand already holds a prop.
   */
  export function meet<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IMeet<Instant>,
  ): ReturnType<typeof reachMeet<Instant>> {
    return reachMeet<Instant>(context, props);
  }

  /**
   * Bring one hand or its held prop to a region of the face.
   *
   * `touch` uses the index tip, `cover` lays the palm, and `wipe` sweeps
   * the palm across the region once and returns it to the site. The hand
   * arrives at `start` and leaves at `end`. Omit `end` to keep contact
   * through the last active sample. Palm placements use the hand's skin.
   *
   * `drink` brings a vessel's rim to the mouth and tips the head during
   * contact. Take the vessel with a grip prepared to present its rim to the
   * mouth. `phone` places the held prop's `screen` site at an ear. Omitting
   * the prop in either case mimes the movement. Other held tools use the
   * site their grip was acquired to present to the named region.
   *
   * The part emits the arrival under the name given by `start`, and records
   * bare hand contact or continued prop custody. Sampling is deterministic.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, hand, region, contact and held prop.
   * @returns The part.
   * @throws {Error} `reach` for an incompatible region
   *   or an infeasible arm trajectory. `affordance` for a missing grip, use
   *   or prop site. `parameter` (axis `end`) for reversed contact instants
   *   or a wipe with no time to travel.
   */
  export function face<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IFace<Instant>,
  ): ReturnType<typeof prepareHumanReachFace<Instant>> {
    return prepareHumanReachFace(context, props);
  }

  /**
   * Prepare the timed approach, face task and return. With a carrier, the
   * task writes only the channels its hand and head movements own.
   */
  export function prepareFaceTask(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHandToFace.IParams>,
  ): IAutoMovieResult<IPreparedFaceTask, IAutoMovieMotionError, Omit<IPreparedFaceTask, "decisive"> | null> {
    const result: ReturnType<typeof handToFace.plan> = handToFace.plan(context);
    const action: typeof result.value = result.value;
    if (action === null) return noHumanMotionValue(result);
    const prepared: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(result, context);
    const motion: typeof prepared.value = prepared.value;
    if (motion === null) return noHumanMotionValue(prepared);
    const value: Omit<IPreparedFaceTask, "decisive"> = {
      end: motion.end,
      part: prepareHumanPlan(motion, context.carrier === undefined ? undefined : {
        name: "faceTask",
        start: 0,
        end: motion.end,
        channels: HUMAN_CHANNEL_ORDER.filter((channel) => action.channels?.includes(channel)),
      }),
    };
    return prepared.success
      ? { ...prepared, value: { ...value, decisive: motion.decisive ?? "ready" } }
      : { ...prepared, value };
  }

  /**
   * Pass one hand or foot through a staged garment opening.
   *
   * Use the jacket's matching `leftSleeveOpening` or `rightSleeveOpening`
   * aperture and exit socket. The jacket is already on the collar or held in
   * the opposite hand at the named handle. Seated footwear uses `opening`
   * with the opposite foot planted. Donning keeps the grip that took the
   * footwear. For static entries without a recorded grip, give `held.site`
   * or use the rear `hold` handle by default.
   * Footwear removal selects a heel-counter grip. `off` reverses a sleeve pass.
   * Call once per opening and use `measureThread` to size the phases.
   *
   * The sleeve grip crosses its opening plane at `times.opening`.
   * For footwear, that instant starts insertion or ends withdrawal.
   * For a rigid collar worn on the actor's stationary neck, `off` takes
   * `held.site` with the free `held.hand` at `times.opening`, raises the
   * collar above the crown by `times.clear`, and keeps it in the hand.
   * These instants place the foot and grip path before the arm is fitted.
   * Leave time after `times.clear` for the seated return.
   * For an indexed-cloth sleeve, supply `material` with the preceding holder
   * solve and its `ready` cue, then place `opening` and `clear` explicitly.
   * The arm crosses the moving rim at `opening`, travelling against its
   * winding normal on donning and with it on removal. The opposite hand's
   * material grip already belongs to the preceding holder solve.
   * When seated, use `material.trouser` to guide one foot from the waistband
   * through its cuff. The two openings and the intervening cloth must admit
   * a straight corridor throughout the move. The prior solve keeps the grip.
   * An indexed glove held by another performer uses `material.glove` from
   * `Performance.soft`. From a standing entry with both feet planted, a
   * free hand aligns outside the cuff at `ready`, crosses with its palm at
   * `opening`, and lies inside the palm chamber at `clear`. Supply the
   * individual `stalls` when the five fingertips must enter their own closed
   * passages. Each oriented loop selects its own cloth wall. Keep the
   * wearer's base and the other joint tracks stationary during this fit.
   * An indexed sock held by another performer uses `material.sock` from the
   * earlier `Performance.soft` solve. The stationary seated wearer reaches the
   * cuff toe-first at `opening` and keeps the full foot inside the fabric from
   * `clear`. The seat and opposite foot stay in their entry pose.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, limb, garment, opening and direction.
   * @returns The limb and grip tracks, custody changes and passage events.
   * @throws {Error} For incompatible garment sites,
   *   entry custody or support, unreachable targets, or an unordered clock.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains the phases, garment sites and film clock for rigid and material sleeves.
   * @evidence contracts/development/implementation.md#principled-implementation Fits the arm at the passage cues and bounds radial clearance across adjacent material observations.
   * @evidence contracts/development/implementation.md#efficient-algorithms Projects the material at its keys during preparation and interpolates the prepared centre while playing.
   */
  export function thread<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IThread<Instant>,
  ): ReturnType<typeof prepareHumanReachThread<Instant>> {
    return prepareHumanReachThread(context, props);
  }

  /**
   * Measure the staged exchange's opening, clear and end in action seconds.
   *
   * Use these instants to lay out the phases for `thread` on the same rigid
   * entry. Material passages take authored cues on the preceding solve's clock.
   *
   * @param context The occurrence's context.
   * @param props The limb, garment, opening, direction and optional holder.
   * @returns The recommended instants from the action's start.
   * @throws {Error} For infeasible passage geometry.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Explains the rigid inputs and the recommended action-clock instants.
   * @evidence contracts/development/implementation.md#principled-implementation Dispatches the limb to its wardrobe geometry and takes the timing from that pass.
   * @evidence contracts/development/implementation.md#efficient-algorithms Measures the staged geometry without building the final playback tracks.
   */
  export function measureThread(
    context: IAutoMovieMotionHumanActionContext,
    props: HumanThreadInput,
  ): ReturnType<typeof measureHumanReachThread> {
    return measureHumanReachThread(context, props);
  }

  /**
   * Measure a posed material rim for a threading key.
   *
   * Read the rim at the intended film second with `Performance.softRim`.
   * The result describes that snapshot's projected opening.
   *
   * @param rim World positions in cyclic material order, last joined to first.
   * @returns The centre, winding normal and centred disk clearance.
   * @throws {Error} When the rim has no usable planar opening.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the cyclic material positions and the projected opening result.
   * @evidence contracts/development/implementation.md#principled-implementation Admits a simple planar projection and uses the closest boundary edge to size the centroid's disk.
   * @evidence contracts/development/implementation.md#efficient-algorithms Reads a single posed boundary and spends quadratic time only on the crossing-edge check.
   */
  export function measureThreadOpening(
    rim: readonly IAutoMovieVector3[],
  ): ReturnType<typeof measureHumanThreadOpening> {
    return measureHumanThreadOpening(rim);
  }

  /**
   * Reach with an open palm, hold the target, and retrace to the entry hand.
   *
   * With `clasp` the hand shakes another: the digits close to `clasp.fingers`
   * over the first quarter of the first pump cycle (a quarter of the hold
   * without a pump) and open again over the last, so the palm arrives and
   * leaves open. `clasp.pump` raises and lowers the palm by its amplitude for
   * `count` whole cycles over the hold, on a sine under a sin-squared envelope
   * so the pump starts and stops at rest; the arm is fitted with the palm at
   * the target and at each extreme and keyed between those fits.
   *
   * @param context The occurrence's context.
   * @param props The hand, palm frame, arrival and departure instants and clasp.
   * @returns The arm and finger tracks, or preparation findings. A failed
   *   pump retains the admitted open-palm approach.
   *   Returns findings for an unordered clock or an
   *   unreachable palm frame (axis `palm`); with a clasp, for a hold of no
   *   length, a pump count that is not a whole number of at least 1 (axis
   *   `clasp.pump.count`), an amplitude not above 0, or a raised or lowered
   *   palm beyond reach (axis `clasp.pump.amplitude`).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the world palm target, arrival and departure, and the returned tracks.
   * @evidence contracts/development/implementation.md#principled-implementation The one arm fits the palm at arrival and retraces its clearance poses on return.
   * @evidence contracts/development/implementation.md#efficient-algorithms Shares the prepared transit poses between the approach and return and reads only the joint curves in playback.
   */
  export function openPalmReturn<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IOpenPalmReturn<Instant>,
  ): ReturnType<typeof prepareHumanOpenPalmReturn<Instant>> {
    return prepareHumanOpenPalmReturn(context, props);
  }

  /**
   * Seat a rigid shell or a neck loop, or remove a rigid shell.
   *
   * For donning, enter with the shell held by `hold` or `brace`. The other
   * hand joins by `times.lifted`. The shell descends to `times.placed` and
   * rides the head from `times.release`. A partner holds their pose through release.
   *
   * For removal, enter with both hands free and the shell worn on your own
   * crown. Keep the head and upper body still. Both hands take the side walls
   * at `times.placed`, lift clear at `times.lifted` and keep holding at
   * `times.release` and after the act. Listen for `capture`, `lifted` and `carried`.
   *
   * With `type: "neckLoop"`, enter holding the loop at one of its two handles.
   * The other hand joins at `times.lifted` if free. The loop seats on the
   * stationary partner's nape at `times.placed` and is worn at `times.release`.
   * If only the carrying hand can clear the final descent, the assistant
   * releases at the `assistRelease` event after the loop clears the crown.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, prop, and shell or loop placement.
   * @returns The overhead course, grips, custody changes and events.
   * @throws {Error} For an unordered clock, incompatible
   *   shell, loop or custody, or an obstructed or unreachable path.
   */
  export function overHead<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props:
      | IAutoMovieMotionHumanReach.IOverHead<Instant>
      | IAutoMovieMotionHumanPlaceOverHead.IReach<Instant>,
  ): ReturnType<typeof prepareHumanReachOverHead<Instant>> {
    return prepareHumanReachOverHead(context, props);
  }

  /**
   * Measure a held shell or neck loop's overhead course in action seconds.
   *
   * For removal, use the measured `placed`, `lifted` and `release` in that
   * order. Lay out the phases for `overHead` on the same entry.
   *
   * @param context The occurrence's context.
   * @param props The shell and its wear site, or the loop and its recipient.
   * @returns The recommended instants from the action's start.
   * @throws {Error} For incompatible shell geometry or
   *   an obstructed path.
   */
  export function measureOverHead(
    context: IAutoMovieMotionHumanActionContext,
    props: HumanOverHeadInput,
  ): ReturnType<typeof measureHumanReachOverHead> {
    return measureHumanReachOverHead(context, props);
  }

  /**
   * Wrap one arm around a stationary partner from behind.
   *
   * Stage the two bodies facing the same way with the actor behind the partner
   * and enough room around the partner's flank. The arm rests its palm on the
   * same side of the chest at `time`. If `end` is earlier than the action's
   * end, the arm withdraws by the same route and returns to the entry pose.
   * Otherwise the palm stays through the final sample.
   *
   * The arm is fitted on the partner's displayed colliders at preparation
   * keys. The part records the unloaded palm contact, the named arrival event
   * and the `clearance.partner` and `reach.margin` defaults it used. Skill and
   * seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, arms, partner, side, height and hands.
   * @returns The part, or a `participant` finding (axis `partner`) for an
   *   absent or moving partner. `reach` (axis `partner`) for a trunk the arms
   *   cannot reach around. `parameter` for a front wrap, another height, a
   *   clasp, multiple arms or an unordered window.
   */
  export function wrap<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IWrap<Instant>,
  ): ReturnType<typeof reachWrap<Instant>> {
    return reachWrap<Instant>(context, props);
  }

  /**
   * Point at a target: the arm raised so the index finger's line passes through
   * the target, held, then relaxed.
   *
   * Use it for a target out of touch. Use `arm` with the `indexTip` surface to
   * touch one, and `AutoMovieMotionHumanLook` to look where the finger points.
   *
   * The arm is fitted once at each key on the body as the action is entered.
   * At `times.point` the wrist lies on the line from the shoulder to the target,
   * as far out as the elbow's `reach.margin` lets it, the hand turned so the
   * index finger runs along that line, and the elbow on its natural pole (Kim,
   * Li, Milutinović and Rosen 2012). The arm leaves its entry place the
   * minimum-jerk time a daily reach takes over the wrist's travel before
   * `times.point` (1.875 times the travel over a 0.55 m/s peak), or at the
   * action's start when that is later, and is back on it by `times.relax`, leaving
   * the line that long before; it holds the line to the action's end when
   * `times.relax` is absent. The hand turns about the wrist toward the target read
   * live at every second, so the index finger's line passes through a moving
   * target, and the fingers take the `point` shape by the same weight.
   *
   * Result: a limb track on the arm, an aim track on the hand and the index
   * finger's first phalanx toward the target, the finger joints of the `point`
   * shape, the target as a live input named `reach.point.<side>`, and the
   * events `point` and `relax` (the latter only with `times.relax`). It reports
   * the default `reach.margin`.
   *
   * Skill and seed change nothing here: the line is exact.
   *
   * Modeled on Godot `AimModifier3D` (`scene/3d/aim_modifier_3d.h` at
   * 7c97c297793ce4711679491d34693a5719a79ebe) for the hand's live aim.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, hand and target.
   * @returns The part, or a `reach` finding for a target
   *   behind the shoulder's frontal plane, or one on the line from the head
   *   through the shoulder, where the elbow has no natural pole: turn toward
   *   it first. `parameter` (axis `times`) for a relax not after the point: order
   *   them. A key the arm cannot take refuses with the limb fit's kind, its
   *   axis under `keys[i]`.
   */
  export function point<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IPoint<Instant>,
  ): ReturnType<typeof reachPoint<Instant>> {
    return reachPoint<Instant>(context, props);
  }

  /**
   * Read an arm's joint angles on a pose: the shoulder girdle, the shoulder,
   * the elbow and the wrist, clinical degrees.
   *
   * Use it to state a trajectory's `rest` from a pose a law knows, such as the
   * entry pose or a key pose it resolved (`AutoMovieMotionHumanPose.resolve`).
   * No refusal; skill and seed change nothing here.
   *
   * Modeled on Unity `HumanPoseHandler.GetHumanPose` for one arm.
   *
   * @param side The arm.
   * @returns The reader of a pose: the arm's angles, clinical degrees.
   */
  export function prepareAngles(
    side: AutoMovieHumanSide,
  ): (pose: IAutoMoviePose) => IAutoMovieMotionHumanArmAngles.IAngles {
    return prepareHumanArmAnglesAngles(side);
  }

  /**
   * An arm moved through its stages as one trajectory: goals reached and held,
   * strokes repeated, paths traced, then back to rest at `back`, or left at the
   * last stage when `back` is absent (a lift, a take).
   *
   * The arm leaves its entry angles at `start` and arrives at the first goal (or
   * the start of its setback) by the first stage's `start`; a stage without
   * `end` is left as soon as it is reached, the last one too when the arm
   * returns. The returned arm takes its entry place again by `back`. The arm
   * is one limb track from `start` to `back` (the action's end when absent),
   * keyed at rest on its entry place at `start`, at rest on each stage's goal as
   * it is reached and left, and back at `back`, so every segment between two
   * stop keys is the minimum-jerk quintic (Flash and Hogan 1985). Strokes and
   * traces keep their interior paths and rests. Each key is fitted once on
   * the displayed body beneath the reach, including recruited recourse. A goal laid on the performer's own
   * segment is held in that segment's frame, read live as the input
   * `reach.<side>.on`, so the hand rides it. A hand `shape` is the shape's
   * finger joints, weighed in over the reach and held to the end.
   *
   * With `keep`, the subjects are laid on every key's goal, placed where the
   * performance has them at that second: a performer's segments among the
   * bodies it clears, an entity's shapes and the scene's obstacles among what
   * no human body carries. The swept arm keeps the requested clearance over
   * the whole trajectory.
   *
   * A goal a lean serves is offered to the trunk as one lean for the arm's
   * goals (`AutoMovieMotionHumanTrunk.within`), joined into the part; the
   * other rungs of the recourse join their own parts.
   *
   * A `trace` stage carries the effector along its path in the path's frame
   * from `start` to `end`: the path is laid out, timed and sized as
   * `AutoMovieMotionHumanTrace.along` lays out, times and sizes it (the
   * minimum-jerk path, timed time-optimally under `trace.velocity` and
   * `trace.acceleration` and stretched over the window, one size drawn per
   * pass), so it starts and ends at rest and joins the stages around it with
   * matched rates. The effector is held on the path's first point the way a
   * goal holds it and carries it along the path. `align` sets how it faces the
   * frame. When the trace inherits the preceding goal's effector, it also
   * inherits that goal's alignment unless `align` is stated. A trace with its
   * own effector defaults to `frame` alignment. With `contact`, a `bear` window
   * of no load opens on a site frame's entity over each stretch the path lies
   * on the surface. A trace with its own effector can be the first stage, so
   * the reach goes to the drawn path's start. Add a goal stage at
   * `AutoMovieMotionHumanTrace.start` when the act needs a separate arrival or
   * hold on the nominal path start.
   *
   * Compatible live goals on one independently moving rigid prop site keep
   * their keys in that site's frame. The grip follows the current leaf or
   * carrier transform between keys, using the prepared base for its fit when
   * given. A separate world hold after release keeps its own frame.
   *
   * An observed prop touch fits the nominal reach and its recourse from the
   * prop's entry frame. Playback introduces the prop's sampled displacement
   * through the approach, follows it through the hold and fades it on return.
   *
   * Refuses with `reach` (axis `stages[i].goal.target`) when a goal lies beyond
   * what the recourse allows, with `feasible` the reachable distance range from
   * the shoulder, and (axis `stages[i].path.points[k]`) for a traced point
   * beyond the arm's reach on the posture beneath the trace at the smallest or
   * the largest size a pass can be drawn at; with `parameter` (axis `stages`)
   * for an empty list or stages out of clock order, (axis `stages[i].end`)
   * for a trace window shorter than its path's time-optimal timing, (axis
   * `stages[i].effector`) for a trace with no effector named on it or on a goal
   * stage before it, and (axis `upright`) for an upright instant before the
   * last stage's leave; as `AutoMovieMotionHumanTrace.along` refuses a path's
   * points and a circle's radius; and with `participant` (axis `subjects`) for
   * a kept entity with no colliders the performance places. The planner refuses
   * a trajectory it cannot keep clear.
   *
   * @param context The occurrence's context.
   * @param props The phases, the arm, the stages, the bend, the recourse, the
   *   kept subjects and the instants.
   * @returns The part with its body recourse, or the findings that prevented it.
   */
  export function arm<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IArm<Instant>,
  ): ReturnType<typeof reachArm<Instant>> {
    return reachArm<Instant>(context, props);
  }

  /** Bind the body recourse and the arm separately for an acquiring caller. */
  export function prepareArm<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IArm<Instant>,
  ): ReturnType<typeof reachPrepareArm<Instant>> {
    return reachPrepareArm<Instant>(context, props);
  }

  /**
   * Both arms moved through their stages, each as `arm` moves it: an arm
   * whose goal lies on the other arm (a hand on the other elbow) holds that
   * goal in the other arm's segment, read live, so it rides it, and crossed
   * arms each ride the other.
   *
   * Refuses as `arm` does for each arm (axes under `left.` and `right.`), and
   * with `parameter` (axis `left.side` or `right.side`) for an arm named on the
   * wrong side.
   *
   * @param context The occurrence's context.
   * @param props The two arms.
   * @returns Both arms' tracks and leans, or any arm already prepared and
   *   the findings for the reach that refused.
   */
  export function both<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IBoth<Instant>,
  ): ReturnType<typeof reachBoth<Instant>> {
    return reachBoth<Instant>(context, props);
  }

  /**
   * The hand less strained by a goal: each hand's elbow placed where it strains
   * least for the goal's wrist (`AutoMovieMotionHumanBend.solve`), and the hand
   * of the lesser strain chosen. Where neither hand reaches, the one with the
   * larger slack (`prepareMeasure`); on an exact tie, the hand on the target's side of
   * the body's heading, and the performer's dominant hand
   * (`AutoMovieMotionHumanDominance.hand`) for a target on its midline.
   *
   * Refuses as `arm` does: `parameter` (axis `goal.effector`) for an
   * effector no arm carries, and `affordance` (axis `goal.effector.prop`) for
   * a held prop no hand holds; give an arm effector or hold the prop first.
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The goal, an optional left-hand target, and the second.
   * @returns The side, or the available hand and the findings that prevented a full comparison.
   */
  export function side(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.ISide,
  ): ReturnType<typeof reachSide> {
    return reachSide(context, props);
  }

  /**
   * A leg moved through its stages (a kick, a step onto a rung, a knee to a
   * pad), planned as `arm` is, the knee bent as `knee` asks.
   *
   * A knee goal folds the knee to its flexion range end, as a knee strike does,
   * and a shin goal lands the leg near its extension; `fold` states the knee's
   * flexion at either instead, so a check raises the knee with the shank
   * hanging below it.
   *
   * The ankle leaves its place as the body is entered at `start`, reaches each
   * stage's goal at its `start` and leaves it at its `end`, and is back on its
   * entry place by `back`. The leg is one limb track keyed at those instants,
   * each key a stop, so every segment between them is the minimum-jerk quintic
   * (Flash and Hogan 1985); it is fitted once at each key on the body as the
   * action is entered, with no trajectory planner: a leg's trajectory crosses
   * no body of its own the way an arm's does. A stroke or a trace stage is
   * keyed at its window's ends.
   *
   * With `shift`, prepare the least level root displacement at each goal key
   * that keeps the reaching and planted ankles within their hips' reach.
   * The other foot keeps its displayed plant and the trunk keeps its heading.
   *
   * An `ankleCross` course bears on the opposite thigh from a stationary
   * seat, preserves its supporting leg and returns the lifted foot to ground.
   * Its fitted joint keys preserve clearance through the full sweep.
   *
   * Result: the limb track, the stages' events and their contact windows, and
   * the defaults and skill ranges the stages read.
   *
   * Refuses as `arm` does, with `parameter` (axis `knee`) for a bend other than
   * a pole (the presets and rules place an elbow), with `parameter` (axis
   * `fold`) for a fold outside the knee's flexion range or with no knee or
   * shin stage, and with `base` (axis `side`) when that leg bears the body's
   * only support. A key the leg cannot
   * take refuses with the limb fit's kind, its axis under `keys[i]`.
   *
   * @param context The occurrence's context.
   * @param props The phases, the leg, the stages, the bend and the instants.
   * @returns The prepared leg part or the finding at its declined stage.
   */
  export function leg<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.ILeg<Instant> | IAutoMovieMotionHumanReach.ILegAnkleCross<Instant>,
  ): ReturnType<typeof reachLeg<Instant>> {
    return "type" in props ? prepareHumanReachAnkleCross(context, props) : reachLeg(context, props);
  }

  /**
   * A strike: a goal met at a speed along `through` (a boundary velocity at
   * contact, Putnam 1993), followed through past the contact, the contact event
   * at the decisive instant.
   *
   * The limb leaves its entry placement at `start` for a wind-up point behind
   * the contact along `through`, then the effector runs the line through the
   * contact with its speed rising as a minimum-jerk profile from rest to the
   * contact speed, exactly at the contact point at `time`, and falling the same
   * way to rest `follow` metres past it, and the limb is back by `end`. The
   * acceleration takes the shorter of half the time from `start` to `time` and the
   * time the effector's travel to the target allows at that speed, so the
   * wind-up lies `speed` times half that time behind the contact. The limb's
   * three channels are recruited proximal to distal as the performer's skill
   * recruits a chain (`AutoMovieMotionHumanVariation.coordination`; Putnam
   * 1993: frozen distal segments for a novice, released ones for an elite): the
   * effector's path takes the first channel's gain of its rise and leaves rest
   * at its onset, within half its way to the wind-up; the middle joint swivels
   * from `windup.bend` toward the contact's bend from the second channel's
   * onset by its gain's share of that excursion; the end turns from
   * `windup.rotation` toward the goal's attitude from the third channel's onset
   * by its gain's share, the effector point kept on the path. Without a
   * `windup`, the bend and the attitude stay the contact's, and only the path's
   * gain applies. The contact's instant and speed stay as given; the pelvis and
   * the trunk are Trunk's. With `impact`, the strike lands past its peak as
   * measured strikes do: the effector runs one minimum-jerk unit whose speed
   * peaks at `speed / impact` before the contact and has fallen to `speed` at
   * it, the unit's rest of the way being the follow-through, so the unit's
   * length and time follow from the follow-through and the share alone. With a
   * `release` drive, the speed is that prop's launch speed at `time`.
   * An authored `windup.target` can instead put the effector off the drive
   * line. A boundary-state quintic leaves that point at rest and meets the
   * same contact position, velocity and acceleration on the original clock.
   *
   * The limb is one limb track keyed where these laws place it: at rest on its
   * entry place at `start` and at the path's onset, at rest on the wind-up, on
   * the contact point at `time`, which it passes through, at rest at the
   * follow-through's end and back on its entry place at `end`. Each goal is
   * fitted on the posture beneath at its key. The position curve integrates
   * the declared drive and joins offsets between keys with rest-to-rest
   * minimum-jerk units (Flash and Hogan 1985). The attitude places the effector
   * on the target at contact. The part emits `contact` at `time`.
   *
   * Refuses as `arm` does, with `parameter` (axis `drive.speed`) for a stated
   * speed that is not positive; (axis `follow`) for a follow-through that does
   * not end before `end`, or is not positive with an `impact`; (axis `impact`)
   * for a share outside (0, 1]; (axis `start`) for instants out of order or a
   * run toward the contact that would start before `start`; (axis
   * `corrections`) for a correction starting out of order or before `start`,
   * or ending at any second other than `time`; and with
   * `affordance` (axis `drive`) for a released prop with no launch at `time`.
   *
   * @param context The occurrence's context.
   * @param props The phases, the limb, the goal, the speed, the direction, the
   *   follow-through and the instants.
   * @returns The part with its contact cue, or the findings that prevented it.
   */
  export function strike<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IStrike<Instant>,
  ): ReturnType<typeof reachStrike<Instant>> {
    return reachStrike<Instant>(context, props);
  }

  /**
   * A reach redirected to a new target at an instant: a minimum-jerk
   * submovement from the old target to the new added to the ongoing path on the
   * same clock (Flash and Henis 1991).
   *
   * The old target is where the limb's wrist or ankle stands at `time`: on the
   * goal the last part beneath holds for the limb then (`context.beneath`,
   * bound by `AutoMovieMotionHumanAuthoring.over`), else as the body is
   * entered. The submovement carries the limb's goal by the step from there to
   * the new target, minimum-jerk over `duration` from `time`, and keeps it to the
   * action's end; with no `duration`, the minimum-jerk time a daily reach takes
   * over that step at its peak speed (1.875 times the step over the peak).
   *
   * The part is one limb track on the limb from `time` to the action's end, keyed
   * at `time` and where the submovement ends: each key the goal beneath there,
   * in the frame that goal is held in and reading the same live input, moved
   * by the step's share; the limb is fitted once at each key on the body as
   * the action is entered, an arm's elbow on its natural pole (Kim, Li,
   * Milutinović and Rosen 2012) and a leg's knee ahead of the body.
   *
   * Skill and seed change nothing here. A key the limb cannot take refuses
   * with the limb fit's kind, its axis under `keys[i]`.
   *
   * @param context The occurrence's context, over the parts that move the limb.
   * @param props The phases, the limb, the new target, the instant and the
   *   time.
   * @returns The part.
   */
  export function redirect<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanReach.IRedirect<Instant>,
  ): ReturnType<typeof reachRedirect<Instant>> {
    return reachRedirect<Instant>(context, props);
  }

  /**
   * How far a target is from a limb's reach at a second, before any posing: the
   * distance from the shoulder or hip, the reach within the margin, the slack,
   * and the lean or step that would close a negative slack.
   *
   * The root is the shoulder or hip joint on the entry posture, or, when the
   * context carries parts (`AutoMovieMotionHumanAuthoring.over`), on the body
   * they carry at the second, so a step or lean beneath brings it along; the
   * target is the frame's origin at the second. The reach is the limb's two
   * segments as far apart as the margin lets them be (a share of their
   * length, or the middle joint flexed at least the margin's least, by the
   * law of cosines),
   * plus the effector's own distance from the end joint (the hand surface or
   * the held point from the wrist, the sole point from the ankle). With the
   * goal's alignment (`align`), a hand, held, worn or foot effector is judged
   * where that goal lays the end joint instead: the wrist or the ankle behind
   * the effector's surface on the target, its end segment turned as the
   * target's frame turns it, against the two segments' reach alone, so a
   * strike that lays its surface on the target reads what it lacks on the
   * goal it is given. The lean is
   * the least forward pitch of the trunk about the hips that brings the target within that reach, up to the defaults' `reach.lean`;
   * where that is not enough, the lean is that limit and the step the slack
   * left there. A leg leans nothing: its step is the whole shortfall. The
   * travel is the effector's straight-line distance from where the entry
   * posture holds it to the target.
   *
   * No refusal but the aligned goal's own (a held prop the hand does not
   * hold); skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The limb, the target, the margin and the goal's alignment.
   * @returns A reader of the measurement in metres and degrees or the frame and alignment findings.
   */
  export function prepareMeasure(
    context: IAutoMovieMotionHumanActionContext,
    props: Omit<IAutoMovieMotionHumanReach.IMeasure, "time">,
  ): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasured, IAutoMovieMotionError, null> {
    return prepareHumanReachMeasurement(context, props);
  }

  /**
   * Prepare a reach measurement for a command that also needs the measured
   * target's world frame for its next stage.
   *
   * @param context The occurrence.
   * @param props The limb and its target.
   * @returns A reader of the target frame and reach at the same second, or their findings.
   */
  export function prepareMeasureFrame(
    context: IAutoMovieMotionHumanActionContext,
    props: Omit<IAutoMovieMotionHumanReach.IMeasure, "time">,
  ): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasuredFrame, IAutoMovieMotionError, null> {
    return prepareHumanReachMeasurementFrame(context, props);
  }

  /**
   * Prepare reach measurements for a world-space point supplied by the caller.
   * A point has no frame for a goal to align on, so the effector's point is
   * judged with its end segment free to turn toward the limb's root.
   *
   * @param context The occurrence and its entry posture.
   * @param props The limb, effector and reach margin.
   * @returns The measurement for each position, in metres and degrees.
   */
  export function prepareMeasurePoint(
    context: IAutoMovieMotionHumanActionContext,
    props: Omit<IMeasuring, "align">,
  ): (point: IAutoMovieVector3) => IAutoMovieResult<IAutoMovieMotionHumanReach.IMeasured, IAutoMovieMotionError, null> {
    return prepareHumanReachPointMeasurement(context, props);
  }


  /** A prepared face task and its action clock. */
  interface IPreparedFaceTask {
    end: number;
    decisive: string;
    part: IAutoMovieMotionHumanPreparedPart;
  }
}
