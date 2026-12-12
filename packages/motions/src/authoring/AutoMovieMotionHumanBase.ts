import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBrace,
  IAutoMovieMotionHumanCrabWalk,
  IAutoMovieMotionHumanCrawl,
  IAutoMovieMotionHumanKneel,
  IAutoMovieMotionHumanLogRoll,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRide,
  IAutoMovieMotionHumanRopeTraverseRope,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanSit,
  IAutoMovieMotionHumanTravelCar,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareBaseClimb } from "../internal/action-preparation/prepareBaseClimb";
import { placeBaseHangingSwing, prepareBaseHangingSwing } from "../internal/action-preparation/prepareBaseHangingSwing";
import { prepareBaseBodySlide } from "../internal/approach-placement/prepareBaseBodySlide";
import { baseBrace } from "../internal/base/baseBrace";
import { baseCrabCycles } from "../internal/base/baseCrabCycles";
import { baseCrabWalk } from "../internal/base/baseCrabWalk";
import { baseDip } from "../internal/base/baseDip";
import { baseFly } from "../internal/base/baseFly";
import { baseFootwork } from "../internal/base/baseFootwork";
import { baseGetUp } from "../internal/base/baseGetUp";
import { baseGlide } from "../internal/base/baseGlide";
import { baseHang } from "../internal/base/baseHang";
import { baseKneel } from "../internal/base/baseKneel";
import { baseLap } from "../internal/base/baseLap";
import { baseLie } from "../internal/base/baseLie";
import { baseLieDown } from "../internal/base/baseLieDown";
import { baseLieOn } from "../internal/base/baseLieOn";
import { baseLower } from "../internal/base/baseLower";
import { baseMeasureRise } from "../internal/base/baseMeasureRise";
import { baseMeasureScoot } from "../internal/base/baseMeasureScoot";
import { baseNestle } from "../internal/base/baseNestle";
import { basePrepareSeating } from "../internal/base/basePrepareSeating";
import { basePump } from "../internal/base/basePump";
import { baseRequireStationarySeatAndFeet } from "../internal/base/baseRequireStationarySeatAndFeet";
import { baseRide } from "../internal/base/baseRide";
import { baseRoll } from "../internal/base/baseRoll";
import { baseRoute } from "../internal/base/baseRoute";
import { baseScoot } from "../internal/base/baseScoot";
import { baseSeat } from "../internal/base/baseSeat";
import { baseSettle } from "../internal/base/baseSettle";
import { baseSitDown } from "../internal/base/baseSitDown";
import { baseStand } from "../internal/base/baseStand";
import { baseStandUp } from "../internal/base/baseStandUp";
import { baseSupport } from "../internal/base/baseSupport";
import { baseTravel } from "../internal/base/baseTravel";
import { prepareBaseFreeCoast } from "../internal/body-kinematics/prepareBaseFreeCoast";
import { measureBaseClimb } from "../internal/climbing/measureBaseClimb";
import { prepareEnteredBase } from "../internal/entry-support/prepareEnteredBase";
import { admitStandingEntry } from "../internal/entry-support/admitStandingEntry";
import { prepareBaseCrawlDescent } from "../internal/floor-support/crawl/prepareBaseCrawlDescent";
import { prepareHumanCrawl } from "../internal/floor-support/crawl/prepareHumanCrawl";
import { measureBaseKneel } from "../internal/floor-support/kneeling/measureBaseKneel";
import {
  prepareBaseKneelDown,
} from "../internal/floor-support/kneeling/prepareBaseKneelDown";
import { prepareKneelTransitionPart } from "../internal/floor-support/kneeling/prepareKneelTransitionPart";
import {
  readFloorRiseEntry,
} from "../internal/floor-support/recovery/readFloorRiseEntry";
import { CRAB_WALK_CYCLE } from "../internal/floor-support/travel/CRAB_WALK_CYCLE";
import { CRAB_WALK_LIFT } from "../internal/floor-support/travel/CRAB_WALK_LIFT";
import { CRAB_WALK_SETTLE } from "../internal/floor-support/travel/CRAB_WALK_SETTLE";
import { CRAB_WALK_STRIDE } from "../internal/floor-support/travel/CRAB_WALK_STRIDE";
import { HUMAN_CRAB_WALK_SHAPES } from "../internal/floor-support/travel/HUMAN_CRAB_WALK_SHAPES";
import { HUMAN_CRAB_WALK_SKIN } from "../internal/floor-support/travel/HUMAN_CRAB_WALK_SKIN";
import { HUMAN_ROLL_CROUCH } from "../internal/floor-support/travel/HUMAN_ROLL_CROUCH";
import { HUMAN_ROLL_SAMPLES } from "../internal/floor-support/travel/HUMAN_ROLL_SAMPLES";
import { HUMAN_ROLL_TUCK } from "../internal/floor-support/travel/HUMAN_ROLL_TUCK";
import { HUMAN_ROLL_TURN } from "../internal/floor-support/travel/HUMAN_ROLL_TURN";
import { prepareBaseLogRoll } from "../internal/floor-support/travel/prepareBaseLogRoll";
import { prepareTimedCrabWalk } from "../internal/floor-support/travel/prepareTimedCrabWalk";
import { prepareBaseTumble } from "../internal/gymnastics/prepareBaseTumble";
import { prepareBaseRopeTranslation } from "../internal/jump-rope/prepareBaseRopeTranslation";
import { prepareBaseRopeTraverse } from "../internal/jump-rope/prepareBaseRopeTraverse";
import { fitHeight as humanSeatingFitHeight } from "../internal/locomotion/human-seating/fitHeight";
import { measure as humanSeatingMeasure } from "../internal/locomotion/human-seating/measure";
import { standEntry as readStandEntry } from "../internal/locomotion/standEntry";
import { prepareBaseSeatedRide } from "../internal/rider-placement/riding/prepareBaseSeatedRide";
import { point as seatedPoint } from "../internal/seated-placement/seated/point";
import { measureBaseSwim } from "../internal/surface-swim/measureBaseSwim";
import { prepareBaseSwim } from "../internal/surface-swim/prepareBaseSwim";
import { measureBaseHangingSwing } from "../internal/suspension-exercise/measureBaseHangingSwing";
import { prepareBaseHangingSwingPlan } from "../internal/suspension-exercise/prepareBaseHangingSwingPlan";
import { prepareBaseCarEntry } from "../internal/vehicle-transfers/prepareBaseCarEntry";

/**
 * What carries the body during an act: the whole-body motion every channel
 * keeps when the act's parts leave it unclaimed.
 *
 * Every act names exactly one base as its `base`, and the base lasts the act's
 * phases (`IAutoMovieMotionHumanPhases.duration`). The parts (a reach, a lean,
 * a step) are layered over it by `AutoMovieMotionHumanAuthoring.act`. Choose
 * the base by what carries the body:
 *
 * - `entered`: whatever the body was entered on, held as it is; the default when
 *   the act changes nothing about the base, and the only base under an overlay
 *   (a gesture performed while walking);
 * - `stand`, `seat`, `kneel`, `lie`: the same, but refused when the body is on
 *   another base, so an act that needs a seated body cannot run on a standing
 *   one by accident; `stand` also lets a standing body settle and sway;
 * - `settle`: a whole posture reached over a window in a frame that may move
 *   (draped over a saddle, lifted over a carrier);
 * - `ride`: carried by a site that moves (a saddle, a seat, a deck);
 * - `hang`: carried by hand and foot holds (a ladder, a rope, a wall);
 * - `travel`: carried across the floor by the feet, walking or running a route in
 *   whole steps between two instants (measure it first with `route`);
 * - `lieDown`, `getUp`: the transitions between standing and the floor, as the
 *   base of an act that goes down to the floor or rises from it.
 *
 * Apart from `lieDown` and `getUp`, a base carries the body; it does not change
 * what carries it. Sitting down and kneeling are actions of their own: perform
 * one before the act, then build the act on the base it ends on.
 *
 * The example keeps whatever the performer stands, sits or kneels on while an
 * arm part moves, then the same act refused unless the performer is seated.
 *
 * @example
 *   const phases = AutoMovieMotionHumanPhases.of(context, {
 *     approach: 0.6,
 *     hold: 0.4,
 *   });
 *   const anywhere = AutoMovieMotionHumanBase.entered(context, { phases });
 *   const seated = AutoMovieMotionHumanBase.seat(context, { phases });
 */
export namespace AutoMovieMotionHumanBase {
  /**
   * Read the fitted point of the body's seat socket in world metres.
   *
   * The seat's front edge, depth and orientation locate the socket. The
   * point includes the height the thighs need to clear the sitting surface.
   *
   * @param body The sitter's rest geometry.
   * @param seat The sitting surface.
   * @returns The point for the seated socket.
   */
  export function seatPoint(
    body: IAutoMovieMotionHumanBody,
    seat: IAutoMovieMotionHumanSeated.ISeat,
  ): IAutoMovieVector3 {
    return seatedPoint(body, seat);
  }

  /**
   * Fit a seat height at the upper side of a signed bearing crossing.
   *
   * Reuses the endpoint measurements. The caller admits the fitted bearing
   * against its material or chooses its own outcome outside the bracket.
   *
   * @param props The two trial heights and the support's clearance reader.
   * @returns The fitted height in metres, or undefined without a crossing.
   */
  export function fitSeatHeight(
    props: IAutoMovieMotionHumanBase.ISeatHeight,
  ): number | undefined {
    return humanSeatingFitHeight(props);
  }

  /**
   * The crab walk's timing and shape (`crabWalk`): `SETTLE`, the seconds the
   * body takes to settle onto its four supports; `STRIDE`, a stride's length
   * in statures; `CYCLE`, one stride cycle's seconds; `SKIN`, how far above
   * the floor a planted palm's surface lies, metres; `LIFT`, how high a
   * swinging hand or foot lifts, metres; `SHAPES`, the trunk's pitch and arch
   * and the neck's angle over the supports, degrees, `plain` and `backbend`.
   * Read them for a law that times or shapes its own phases on a crab walk.
   */
  export const CRAB: IAutoMovieMotionHumanBase.ICrab = {
    get SETTLE(): number {
      return CRAB_WALK_SETTLE;
    },
    get STRIDE(): number {
      return CRAB_WALK_STRIDE;
    },
    get CYCLE(): number {
      return CRAB_WALK_CYCLE;
    },
    get SKIN(): number {
      return HUMAN_CRAB_WALK_SKIN;
    },
    get LIFT(): number {
      return CRAB_WALK_LIFT;
    },
    get SHAPES(): IAutoMovieMotionHumanBase.ICrab["SHAPES"] {
      return HUMAN_CRAB_WALK_SHAPES;
    },
  };

  /**
   * The floor roll's tuck and timing (`roll`): `TUCK`, the tuck's clinical
   * joint angles by bone, degrees (trunk, head, legs and arms); `CROUCH`, the
   * seconds to crouch into the tuck and to rise from it; `TURN`, the seconds
   * the turn takes; `SAMPLES`, how many samples of the turn the root's travel
   * is integrated over. Read them for a law that keys its own phases on a roll
   * (provisional angles and seconds, as `roll` states).
   */
  export const ROLL: IAutoMovieMotionHumanBase.IRollTuck = {
    get TUCK(): IAutoMovieMotionHumanBase.IRollTuck["TUCK"] {
      return HUMAN_ROLL_TUCK;
    },
    get CROUCH(): number {
      return HUMAN_ROLL_CROUCH;
    },
    get TURN(): number {
      return HUMAN_ROLL_TURN;
    },
    get SAMPLES(): number {
      return HUMAN_ROLL_SAMPLES;
    },
  };

  /**
   * Keep the body exactly as it was entered, on whatever carries it, for the
   * whole act.
   *
   * Use it when the act changes nothing about the base and needs no check of
   * it: a gesture, a look, a hand's task. For a body that should settle into
   * quiet standing and sway, use `stand`; to refuse an act entered on the wrong
   * base, use `stand`, `seat`, `kneel` or `lie`.
   *
   * The base lasts the action's phases. It can release an arm's non-grip
   * bearings. A hand that holds a prop at the entry
   * is always left to the prop's custody, with its arm, digits and bearing:
   * custody carries it while no part of the act drives it.
   *
   * Result: under an overlay, a part with no track and no contact, so the
   * carrier's motion beneath (the walk a gesture rides on) keeps every channel
   * the act's parts leave. Otherwise the entry's displayed pose held still:
   * one root track and one joint track per joint of that pose but a holding
   * hand's, each a single key at 0 s written over the whole act, and every
   * support the body rested on at the entry (the feet, the seat, a knee, a
   * hand on a rail) open as a contact window over the whole act, but a
   * holding hand's. No event, no defaults.
   *
   * Variation: none; the entry decides everything.
   *
   * Source: the entry state the performance hands over, held as a constant
   * track (ozz-animation `744eb9d`, MIT, `runtime/animation.h`: a track of
   * one key holds its value).
   *
   * @param context The occurrence's context.
   * @param props The act's phases and optional arm release.
   * @returns The base, as data.
   */
  export function entered(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IEntered,
  ): IAutoMovieMotionHumanPreparedPart {
    return prepareEnteredBase(context, props);
  }

  /**
   * Keep the displayed entry as in {@link entered} when the body can stand.
   * An airborne entry may land. A carrier already owns the base and keeps
   * its own pose and supports.
   *
   * @param context The occurrence's opening pose and base.
   * @param props The act's phases and optional arm release.
   * @returns The held part or a base finding for an incompatible entry.
   */
  export function enteredStanding(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IEntered,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    const admitted: ReturnType<typeof admitStandingEntry> = context.carrier === undefined
      ? admitStandingEntry(context)
      : { success: true, value: undefined };
    if (!admitted.success) return admitted;
    return { ...admitted, value: prepareEnteredBase(context, props) };
  }

  /**
   * Require the seat and both planted feet to bear on stationary supports.
   *
   * Check each prop once through the end of the window. Ground is stationary.
   * A prop must confirm it rests through that second. Report the first support
   * that is absent, of the wrong contact kind or moving.
   *
   * @param context The seated entry and its support readers.
   * @param props The required duration and the caller's refusal detail.
   * @throws {Error} `base` for an inadmissible support.
   */
  export function requireStationarySeatAndFeet(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IStationarySeatAndFeet,
  ): ReturnType<typeof baseRequireStationarySeatAndFeet> {
    return baseRequireStationarySeatAndFeet(context, props);
  }

  /**
   * Sit down from standing onto a seat.
   *
   * A low seat can name its contact or use the descent's fitted contact.
   * Any working-foot approach precedes the descent. A high or astride seat
   * fits the mount through `times.seated`, with explicit contact and
   * commitment treated as assertions. A low seat's optional ankle cross
   * follows `times.seated`.
   *
   * The part emits `commit`, `seatContact` and `seated` in action seconds.
   * It declares the seated base and the supports the transition uses.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, seat, back and legs.
   * @returns The seating transition part.
   * @throws {Error} `base` on `base` for a nonstanding
   *   entry or on `seat` outside 20 degrees of the seat heading. `affordance`
   *   on `back` when leaning without a backrest. `reach` on `seat` for a
   *   seat too low or too far. `parameter` for infeasible event or hold times.
   */
  export function sitDown<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISitDown<Instant>,
  ): ReturnType<typeof baseSitDown<Instant>> {
    return baseSitDown<Instant>(context, props);
  }

  /**
   * Prepare the seat transition and its contact clock for the entered body.
   *
   * The transition reports its actual contact events. A prescribed clock
   * determines when the body settles and when the hold ends. For a mount,
   * those times reach the support and limb preparation before it fits.
   * A natural descent can lengthen its moving phase to meet the arms' pace.
   * Its seated hold keeps its duration.
   * @param context The entered body and the support readers.
   * @param props The destination support and the desired seated posture.
   * @param timing An optional surrounding action's seat instants.
   * @returns The seating part, posture reader and fitted times.
   */
  export function prepareSeating(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanSit.IParams,
    timing?: IAutoMovieMotionHumanBase.ISeatClock,
  ): ReturnType<typeof basePrepareSeating> {
    return basePrepareSeating(context, props, timing);
  }

  /**
   * Read the nominal low-seat descent time for this body.
   *
   * The lengths scale with the body's size (Froude scaling, Alexander 1984).
   * Use them to author `sitDown`'s descent phases. A working-foot approach or
   * high mount uses the contact clock returned by `prepareSeating` instead.
   *
   * Modeled on Unity `Animator.MatchTarget`'s normalized start and end times, given here in seconds.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The seat and the manner.
   * @returns The timing or a manner finding with no usable duration.
   */
  export function measureSit(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureSit,
  ): ReturnType<typeof humanSeatingMeasure> {
    return humanSeatingMeasure(context, props);
  }

  /**
   * Stand up from a fixed seat over the feet, keeping the entry heading.
   *
   * The feet draw back as needed. The palms push on the thighs by default,
   * or on both armrests with `push: "armrests"`. Seat bearing ends at
   * `times.seatOff`. The pelvis reaches its standing place at
   * `times.standing`, with the remaining time for upright stabilization.
   * The part ends standing.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, push and facing.
   * @returns The standing transition part.
   * @throws {Error} `base` on `base` for a nonseated
   *   entry or a high seat with a foot off the floor. `affordance` on `seat`
   *   for a moving support, or on `push` for missing armrests or `"none"`.
   *   `parameter` on `to` for a turn, or on `at` unless
   *   `0 < seatOff < standing < phases.end`.
   */
  export function standUp<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IStandUp<Instant>,
  ): ReturnType<typeof baseStandUp<Instant>> {
    return baseStandUp<Instant>(context, props);
  }

  /**
   * Read how long standing up from a seat takes for this body.
   *
   * Returns the nominal rise before any preparatory foot draws. For a seated
   * entry, the height is measured above its supporting floor in units of the
   * body's popliteal height. Other entries use a seat at popliteal height.
   * The manner sets the tempo. Seat-off is a share of the rise.
   *
   * Modeled on Unity `Animator.MatchTarget`'s normalized times, given here in seconds.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The manner.
   * @returns The timing or a manner finding with no usable duration.
   */
  export function measureRise(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureManner,
  ): ReturnType<typeof baseMeasureRise> {
    return baseMeasureRise(context, props);
  }

  /**
   * Lower from standing onto one or both knees, or rise from a half kneel.
   *
   * The leading knee lands at `times.contact`. On both knees the trailing
   * knee lands at `times.settled`. A half kneel holds from the first landing.
   * `on`, when present, names the leading knee's horizontal place at contact.
   * The hands stay free by default. `hands: "thigh"` places a palm on each
   * reachable thigh. The kneeling keys follow Pollard, Porter and Redfern
   * (2011, J Appl Biomech 27:233).
   *
   * With `hands: "floor"`, give one free palm its own fixed, finite floor
   * face and an arrival after both knees land. The trunk hinges over the
   * retained knees and feet. The palm bears from `palmContact` to the end.
   *
   * With `rise: true`, reverse a matching free-handed half-kneel descent or
   * rise from a still reverse-lunge half kneel whose knee and both feet bear
   * on the default ground plane. The leading knee bears until `times.contact`,
   * and both feet stand by `times.settled`.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, knees, lead, hands, palm and knee site.
   * @returns A kneeling or standing base with its contacts and events.
   * @throws {Error} `parameter` for unordered landings
   *   or a missing approach or hold, `reach` for an infeasible site, `base`
   *   for an incompatible entry or lost support, and `affordance` for an
   *   unavailable floor face or a kneeling entry that cannot join the fitted rise.
   */
  export function kneelDown<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IKneelDown<Instant>,
  ): ReturnType<typeof prepareBaseKneelDown<Instant>> {
    return prepareBaseKneelDown(context, props);
  }

  /**
   * Descend onto the knees on the transition's own clock.
   *
   * Fit the legs and thigh contacts for a half kneel, both knees, or sitting
   * on the heels. Hold the fitted posture and optionally reverse the descent.
   * The transition's base supplies its contact and arrival events. Use
   * {@link kneelDown} to place knee contacts on an existing action clock.
   *
   * @param context The occurrence's standing entry.
   * @param props The knee supports, manner, hold and optional rise.
   * @returns The prepared clock, base and composition cues.
   * @throws {Error} For an inadmissible posture or hold.
   */
  export function prepareKneelTransition(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanKneel.IParams,
  ): ReturnType<typeof prepareKneelTransitionPart> {
    return prepareKneelTransitionPart(context, props);
  }

  /**
   * Read how long kneeling down takes for this body.
   *
   * The provisional phase lengths scale with the square root of hip height
   * (Alexander 1984) and the resolved manner's tempo. Contact shares divide
   * those same lengths and exclude the hold.
   *
   * @param context The occurrence's context.
   * @param props The knees and the manner.
   * @returns The descent seconds and the leading and trailing contact shares.
   * An inadmissible manner returns a parameter finding and no timing.
   */
  export function measureKneel(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureKneel,
  ): ReturnType<typeof measureBaseKneel> {
    return measureBaseKneel(context, props);
  }

  /**
   * Slide along a fixed seat with both feet planted and the palms on the thighs.
   *
   * Positive `by` moves toward `side`, right by default. The pelvis
   * unweights at `times.seatOff` and loads again at `times.seatContact`.
   * The seat bears continuously. The slide completes at the phases' end,
   * on the entered seat.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, distance and side.
   * @returns The seated shift part.
   * @throws {Error} `base` on `base` for a nonseated
   *   entry or a high seat with a foot off the floor. `affordance` on `seat`
   *   for a moving support. `reach` on `seat` outside named seat material.
   *   `parameter` on `by` beyond 0.35 thigh lengths, or on `at` unless
   *   `0 < seatOff < seatContact < phases.end`.
   */
  export function scoot<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IScoot<Instant>,
  ): ReturnType<typeof baseScoot<Instant>> {
    return baseScoot<Instant>(context, props);
  }

  /**
   * Read how long a scoot's slide takes for this body and where its seat
   * events fall.
   *
   * The slide lasts `0.6 + |by|` seconds (provisional). The seat bones
   * unweight over its first 15 % and bear fully again over its last 15 %
   * (provisional), so `seatOff` and `seatContact` are those shares of it: time
   * `times.seatOff` at least the first share after the act's start, since the
   * unweighting is the scoot's own preparation.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The distance along the seat.
   * @returns The slide's seconds and its seat events' shares.
   * @throws {Error} `parameter` on `by` beyond 0.35 thigh
   *   lengths.
   */
  export function measureScoot(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureScoot,
  ): ReturnType<typeof baseMeasureScoot> {
    return baseMeasureScoot(context, props);
  }

  /**
   * Step into a wide, lowered stance with the palms raised toward the force.
   *
   * The rear foot lands at `time`, publishing `set` in action seconds. The
   * stance holds through the phase end. The producer fits the mass centre
   * over the widened sole hull at the set key, including both raised arms.
   * The force is ahead by default or comes from `anticipation.target`.
   * With `palms`, both hands reach their own finite pad on a stationary
   * fixture at `time`. The pads bear the distal arm loads through the hold
   * while the soles keep their plants. This hold needs an unmoving base and
   * no active balance correction.
   *
   * @param context The occurrence's context.
   * @param props The phases, set instant, kind of brace and optional pads.
   * @param anticipation The force source and optional balance correction.
   * @returns The stance with foot plants, any palm bearings and the `set` event,
   *   or the finding for the entry, set instant, pad or displayed palm. If the
   *   bearing fails during fitting, the result carries the lowered stance.
   */
  export function brace<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IBrace<Instant>,
    anticipation: Pick<
      IAutoMovieMotionHumanBrace.IParams,
      "target" | "balance"
    > = {},
  ): IAutoMovieResult<
    IAutoMovieMotionHumanPreparedPart,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanPreparedPart | null
  > {
    return baseBrace<Instant>(context, props, anticipation);
  }

  /**
   * Lower from standing so a palm reaches a low point, then stand upright.
   *
   * The goal's position is read at `times.deepest` and the palm approaches
   * it from above. `auto` squats at floor height and otherwise uses the bend
   * planner's reach-based choice of stoop, semi-squat or squat. A named free
   * hand braces on its own thigh (Kingma, Faber and van Dieen 2016).
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, goal, hand, strategy and brace.
   * @returns The lowering and return with both feet bearing and their events,
   *   or the entry, clock, brace or palm reach finding.
   */
  export function lower<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ILower<Instant>,
  ): ReturnType<typeof baseLower<Instant>> {
    return baseLower<Instant>(context, props);
  }

  /**
   * Lower and return the pelvis over the two entry foot plants.
   *
   * Use stationary supports and a positive depth in metres. The pelvis
   * reaches the authored depth at `times.deepest` and returns at `times.end`.
   * The `deepest` and `upright` events use action seconds.
   *
   * @returns The dip or findings about a nonstanding or
   *   unplanted entry, `affordance` for moving supports, `parameter` for
   *   invalid instants or depth, or `reach` when the knees cannot take it.
   */
  export function dip<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IDip<Instant>,
  ): ReturnType<typeof baseDip> {
    return baseDip<Instant>(context, props);
  }

  /**
   * Step the feet onto declared footfalls, in place or along a short trajectory.
   *
   * Each foot stays on its last target until it leaves. The command fits the
   * ankle and pelvis at each departure, swing clearance key and landing.
   * `slide` keeps a bearing window during travel. `sink` lowers the pelvis
   * at its declared keys. `weight` shifts it toward one foot by a share of
   * the way from the feet's centre to that ankle, a weight shift or sway
   * with no step; the far leg's reach then caps the pelvis height. With
   * `on`, the tracks follow the prop's live frame.
   * Each landing publishes `footfall1`, `footfall2`, and so on, in list order.
   * The upper body stays in the entry posture.
   *
   * The motion uses DanceFootwork's swing clearance and pelvis reach kernels,
   * with prepared key curves from Flash and Hogan (1985) and keyed two-bone
   * fits as in ozz-animation 744eb9d (`ik_two_bone_job.h`).
   *
   * @param context The occurrence's context.
   * @param props The phases, window, footfalls, sink, weight, lift and support.
   * @returns Root and leg tracks, foot contacts and the landing events.
   * Reports `reach` (axis `steps[i].target`) for a
   *   footfall beyond the leg's reach. `base` when either entry foot is
   *   unplanted. `parameter` for an invalid window, lift, sink or weight
   *   key, footfall order, or two overlapping swings.
   */
  export function footwork<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IFootwork<Instant>,
  ): ReturnType<typeof baseFootwork<Instant>> {
    return baseFootwork<Instant>(context, props);
  }

  /**
   * Carry the body through the air along a route, as on a wire.
   *
   * The root follows the polyline by arc length on one minimum-jerk profile;
   * once the feet leave, the heading turns the short way onto the travel and
   * the feet lift heel first. With `land`, the root arrives at standing height
   * before the window closes and both feet hold their landing.
   *
   * Result: the base plan; no support while flying, both feet planted after a
   * landing; it declares the `airborne` base, or `standing` after a landing.
   *
   * The route and foot rocker come from the wire flight. The distance clock
   * uses Flash and Hogan (1985); three.js `Curve.getPointAt` illustrates
   * reading a path by distance rather than by segment index.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The phases, route, window and landing.
   * @returns The flight or findings about its window, route, landing height
   *   or fitted feet.
   */
  export function fly<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IFly<Instant>,
  ): ReturnType<typeof baseFly> {
    return baseFly<Instant>(context, props);
  }

  /**
   * Sit on a seated partner's lap: the seat bones lowered onto the partner's
   * thighs (the place `lap` on the partner), the feet planted beside the
   * partner's, settled at `times.seated`. Place the named instants at the
   * fitted seconds so the bilateral material fit stays on the partner's clock.
   *
   * Result: the base plan; contact windows on the seat bones on the partner's
   * thighs and on the feet; it declares the `seated` base.
   *
   * Modeled on Unity `Animator.MatchTarget` for the seat bones landing on the partner's lap.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants and partner.
   * @returns The base plan or findings on the partner, lap height or fitted clock.
   */
  export function lap<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ILap<Instant>,
  ): ReturnType<typeof baseLap<Instant>> {
    return baseLap<Instant>(context, props);
  }

  /**
   * Slide a lying body to a partner's region and follow it from contact.
   *
   * Stage the regions at matching heights on a horizontal support. The slide
   * holds the entry joint angles and closes along the receiver's outward
   * normal. From `end` the root follows the bone under the receiving region.
   *
   * @returns The slide and attachment, or the findings and any retained
   *   entry support.
   */
  export function nestle<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.INestle<Instant>,
  ): ReturnType<typeof baseNestle<Instant>> {
    return baseNestle<Instant>(context, props);
  }

  /**
   * Stand quietly for the whole act: feet planted, the body settling upright
   * over them, the arms hanging relaxed, swaying slightly.
   *
   * Use it for any act performed standing in place (a talk, a look around, a
   * reach on the spot). To hold the entry posture exactly, with no settle and
   * no sway, use `entered`.
   *
   * Inputs: `phases`, the act's phases, which the base lasts; `sway`, the
   * sway's RMS in metres (0 stands still; skill-scaled when absent); `side`,
   * the side whose frame the side-to-side sway is signed in (right when
   * absent); `on`, the prop stood on, whose motion carries the stance (the prop
   * both entry feet stand on when absent).
   *
   * Result: the whole posture at every second. The feet keep the plants the
   * entry left (a foot not yet planted lands beside the other, turned out 7°).
   * Over the first 0.5 s the pelvis moves on a minimum-jerk trajectory to the
   * middle of the feet, 5 mm below full extension so the knees are not locked,
   * and the column comes upright, inclined slightly forward at the ankles. The
   * arms hang with 12° of elbow flexion, clear of the thighs. Both feet are
   * contact windows over the whole act. No event, no defaults.
   *
   * Refusals: `base` (axis `base`) when the body was entered neither standing
   * nor from the air; perform a stand or a rise before this act, or build it on
   * `entered`. A body entered from the air with no foot planted lands its feet
   * beside each other, and is refused `base` when its drop would land faster
   * than gravity; end the preceding action on the floor.
   *
   * Variation: the sway moves the root on two seeded smooth signals below 1 Hz,
   * side to side and front to back, with an RMS of 3 mm for an elite and 4.8 mm
   * for a novice; another seed sways along another path.
   *
   * Source: quiet-stance sway (Prieto et al. 1996), less sway with skill
   * (Perrin et al. 2002); the foot progression angle (Perry and Burnfield, Gait
   * Analysis, 2nd ed.); minimum-jerk motion (Flash and Hogan 1985).
   *
   * @param context The occurrence's context.
   * @param props The act's phases and the stance's sway, side and support.
   * @returns The prepared stance or findings about the entry, support or sway.
   */
  export function stand(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IStand<string>,
  ): ReturnType<typeof baseStand> {
    return baseStand(context, props);
  }

  /**
   * Read the standing reference at entry, before the stance settles.
   *
   * This measures standing geometry for a pose or target. It keeps the
   * reference's ordinary floor admission, without requiring a standing base
   * for an action that uses a carrier.
   *
   * @param context The occurrence supplying the entry and body.
   * @returns The opening posture or findings from the stance and its support.
   */
  export function standEntry(
    context: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof readStandEntry> {
    return readStandEntry(context);
  }

  /**
   * Check the entry used by both standing tracks and a standing posture fit.
   * An airborne body may land onto the stance.
   *
   * @param context The occurrence.
   * @internal
   */
  export function requireStanding(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
    return admitStandingEntry(context);
  }

  /**
   * Stay seated for the whole act, exactly as the body sat down.
   *
   * Use it for any act performed seated (a drink at a table, typing, a talk on
   * a bench), so the act refuses a body that is not sitting. To sit down, use a
   * sitting action before the act. For a seat that moves (a saddle, a car
   * seat), use `ride`.
   *
   * Inputs: `phases`, the act's phases; the base lasts their duration.
   *
   * Result: the entry posture held as `entered` holds it, and an empty part
   * under an overlay. The supports it rested on (the seat bones, the feet, a
   * back, an armrest) stay open as contact windows over the whole act. No
   * event, no defaults.
   *
   * Refusals: `base` (axis `base`) when the body was not entered seated;
   * perform a sit before this act, or build it on `entered`.
   *
   * Variation: none; the entry decides everything.
   *
   * Source: the entry state the performance hands over.
   *
   * @param context The occurrence's context.
   * @param props The act's phases.
   * @returns The held base or the finding for a different entry posture.
   */
  export function seat(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IProps<string>,
  ): ReturnType<typeof baseSeat> {
    return baseSeat(context, props);
  }

  /**
   * Stay kneeling for the whole act, exactly as the body knelt.
   *
   * Use it for any act performed on one or both knees (tying a shoe, tending a
   * fire, a proposal), so the act refuses a body that is not kneeling. To kneel
   * down, use a kneeling action before the act. For a squat on the feet, use
   * `entered` on the crouched body.
   *
   * Inputs: `phases`, the act's phases; the base lasts their duration.
   *
   * Result: the entry posture held as `entered` holds it, and an empty part
   * under an overlay. The knee or knees and the feet it rested on stay open
   * as contact windows over the whole act. No event, no defaults.
   *
   * Refusals: `base` (axis `base`) when the body was not entered kneeling;
   * perform a kneel before this act, or build it on `entered`.
   *
   * Variation: none; the entry decides everything.
   *
   * Source: the entry state the performance hands over.
   *
   * @param context The occurrence's context.
   * @param props The act's phases.
   * @returns The held base or the finding for a different entry posture.
   */
  export function kneel(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IProps<string>,
  ): ReturnType<typeof baseKneel> {
    return baseKneel(context, props);
  }

  /**
   * Stay lying for the whole act, supine, prone or on a side, exactly as the
   * body lay down.
   *
   * Use it for any act performed lying (reading in bed, a sit-up's rest, a
   * wounded soldier's reach), so the act refuses a body that is not lying. To
   * lie down, use a lying action before the act. To roll over, use a turning
   * action; this base never changes the side the body lies on.
   *
   * Inputs: `phases`, the act's phases; the base lasts their duration.
   *
   * Result: the entry posture held as `entered` holds it, and an empty part
   * under an overlay. The surface the body lay on stays open as its contact
   * windows over the whole act. No event, no defaults.
   *
   * Refusals: `base` (axis `base`) when the body was not entered lying; perform
   * a lie down before this act, or build it on `entered`.
   *
   * Variation: none; the entry decides everything.
   *
   * Source: the entry state the performance hands over.
   *
   * @param context The occurrence's context.
   * @param props The act's phases.
   * @returns The held base or the finding for a different entry posture.
   */
  export function lie(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IProps<string>,
  ): ReturnType<typeof baseLie> {
    return baseLie(context, props);
  }

  /**
   * Carry the body on something that moves under it: a rider on a saddle, a
   * driver or passenger on a seat, a person standing on a deck, a tread or two
   * horses' backs. The body keeps its place on the site and leans against the
   * site's starts, stops and turns.
   *
   * Use it as the base of any act performed on a moving carrier. For a seat
   * that does not move, use `seat`; for a body still settling into a pose on
   * the carrier (mounting, a lift), use `settle` first.
   *
   * Inputs:
   *
   * - `phases`: the act's phases; the base lasts their duration;
   * - `site`: the carrying site on its entity (a saddle's `seat`, a car's
   *   `driverSeat`, an escalator's `tread`);
   * - `posture`: how the body rests there: `seat` (the sitting bones), `astride`
   *   (the sitting bones and both thighs on the carrier's flanks), `stand`
   *   (both feet) or `hang` (no support of its own; the law's grips hold it);
   * - `share`: how much of the balance angle `atan(a_h / g)` against the site's
   *   horizontal acceleration the body leans by, from 0 (rigid) to 1 (full);
   *   the `ride.leanShare` default when absent;
   * - `attitude`: how much of the carrier's own pitch and roll since the start
   *   the body leans back against, from 0 (none, the default) to 1 (stays
   *   upright while the horse rears or the deck rolls);
   * - `average`: ride the site averaged over one stride of the carrier, so the
   *   body keeps level while the back rises and falls under it (absent: off);
   * - `feet`: the two carrying sites under a standing body, or two rigid pegs
   *   on the astride seat's prop. An astride entry must already meet them.
   *
   * Result: the base plan for the act's whole duration. It writes the whole
   * posture: the entry posture at its starting offset from the site, turned
   * about the site's contact point by the lean and the attitude response. Its
   * contact windows, over the whole act, are the sitting bones (`seat`), the
   * sitting bones and both thighs (`astride`), both feet each on its site
   * (`stand`), or none (`hang`). An astride ride with pegs also holds both soles
   * and carries the displayed entry at a fixed seat-relative pose. Other rides
   * report the `ride.leanShare` default when `share` is absent.
   *
   * Refusals:
   *
   * - `participant` (axis `average`): the carrier publishes no `stride` cycle;
   *   ride the site as it moves, or give the carrier a stride;
   * - `parameter` (axis `feet`): foot sites with a posture other than `stand`
   *   or `astride`. An astride ride with pegs needs rigid carry.
   * - `affordance` (axis `site` or `feet.<side>`): the seat and pegs do not
   *   belong to the same rigid prop frame.
   * - `reach` (axis `feet.<side>`): a displayed sole misses its peg or lies
   *   against the wrong normal.
   *
   * Variation: none; the base is a pure function of the carrier's movement.
   *
   * Source: the inverted pendulum's balance angle under a support's
   * acceleration (d'Alembert); the stride-averaged seat after Pfau et al. 2009,
   * Science 325:289.
   *
   * @param context The occurrence's context.
   * @param props The phases, the site, the posture on it, the lean and attitude
   *   shares, the averaging and the foot sites.
   * @returns The base part or the rider's support findings. A seated ride keeps
   *   its admitted carried posture if an independent ground plant refuses.
   */
  export function ride(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IRide<string>,
  ): ReturnType<typeof baseRide> {
    return baseRide(context, props);
  }

  /**
   * Bring the whole body into a given posture over a window, in a frame that
   * may move, and keep it there: a body draped over a saddle, a carried body
   * lifted over its carrier's shoulder, a gymnast set down on a beam.
   *
   * Use it when the body ends in a posture you can state, held by something
   * else's motion. For a rider sitting on a moving seat, use `ride`; for holds
   * that carry the body from stance to stance, use `hang`; for one limb or the
   * trunk only, use that owner (`AutoMovieMotionHumanReach`,
   * `AutoMovieMotionHumanTrunk`, `AutoMovieMotionHumanPose`) over `entered`.
   *
   * Inputs:
   *
   * - `phases`: the act's phases; the base lasts their duration;
   * - `posture`: the posture to reach, expressed in `frame`: its root in the
   *   frame's metres, its yaw, pitch and roll composed after the frame's
   *   rotation, its joints as they are;
   * - `frame`: the frame the posture is expressed in, read live at every second,
   *   so a site on a moving entity carries the body with it;
   * - `via`: points the root passes through on the way, in order (absent: a
   *   direct trajectory);
   * - `start`: the instant the body leaves its entry.
   * - `end`: the instant it holds the target posture, later than `start`.
   *
   * Before `start` the base holds the entry as `entered` does. The root
   * then follows keys in `frame`, read live as the input `settle`. The keys
   * are the entry root, any evenly spaced via points, and the target root.
   * A window that opens at action time zero inherits the entry's world
   * linear velocity. Preparation subtracts the frame's linear and angular
   * contribution before expressing that velocity in the frame's axes. The
   * inherited rate decays by the first via point or by the closing key.
   * A later opening starts at rest in the frame. The root comes to rest
   * relative to the frame at `end`. The heading turns on the same
   * window. Every joint the target sets is written over what lies beneath by
   * a weight rising from 0 at `start` to 1 at `end` on the minimum-jerk
   * profile. From `end` the body
   * rides the frame in the target posture. No contact windows: the commands
   * that bear the body (a seat, a hold, a bearing) declare theirs. No event,
   * no defaults.
   *
   * Refusals: `parameter` (axis `to`) when `end` does not follow `start`.
   * name a closing instant later than the opening one. A frame or via point
   * that cannot be read is refused as `AutoMovieMotionHumanFrame.prepareAt` refuses
   * it.
   *
   * Variation: none of its own; the via points are the law's places, which vary
   * as places do, and the window's length comes from the phases.
   *
   * Source: minimum-jerk motion and via-point splines (Flash and Hogan 1985); a
   * weighted layer over the motion beneath (ozz-animation `744eb9d`, MIT,
   * `runtime/blending_job.h`).
   *
   * @param context The occurrence's context.
   * @param props The phases, the target posture and its frame, the via points
   *   and the window.
   * @returns The base lasting the phases' duration, or the original timing or
   *   frame finding.
   */
  export function settle(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISettle<string>,
  ): ReturnType<typeof baseSettle> {
    return baseSettle(context, props);
  }

  /**
   * Hang the body on its hand and foot holds and carry it from stance to
   * stance: climbing a ladder, a rope, a tree or a wall, crossing monkey bars
   * or a level rope, or moving a seated body to another seat through its feet
   * (a stand-pivot transfer, the pelvis bearing on each seat in turn). Each new
   * hold takes weight before the old one lets go.
   *
   * Use it as the base of any act whose holds carry the body's weight. For a
   * body that stands, sits or kneels, use `stand`, `seat` or `kneel`; for a
   * carrier that moves by itself, `ride`; for a body settling into one pose,
   * `settle`. The hands and feet need no grip or plant part of their own: the
   * holds place them.
   *
   * Inputs:
   *
   * - `phases`: the act's phases; the base lasts their duration;
   * - `stances`: the stances in order, at least one. Each is reached at its
   *   instant `at`; the move into it opens at the stance before's instant, or
   *   at the action's start for the first, and the last stance holds until the
   *   phases' end. Each stance lists its `holds`, at least one: a hand, a foot,
   *   a knee or the pelvis on a seat (`effector`) bearing on a `target`, which
   *   is a site of the entity that owns it (a rung, a rail, a branch, a rope's
   *   line), a frame offset from such a site (two hands a shoulder's width
   *   apart on one rung, a foot on a rung's crown), the floor under a point for
   *   a foot that has not left it, or a frame offset from that floor point (a
   *   starting block's plate inclined on the floor when no block is staged),
   *   whose origin the effector presses on along its +Y; a floor hold and its
   *   offset are read once, at the act's start. A hold's `kind` is `grip` (a
   *   hand closed on a handle; the default for a hand) or `bear` (pressed by
   *   the body's weight; the default otherwise), and `step` sets it down anew
   *   on the same place (a regrip). A stance may let limbs go `free`, `prefer`
   *   a posture its solve stays nearest (a hanging tuck), and `turn` its
   *   heading (a quarter turn to lie along a rope);
   * - `braced`: the holds belong to one rigid frame the hands brace on (a ladder,
   *   monkey bars, a wall), so every stance keeps the body's roll square to it
   *   and the pelvis centred over the holds (absent: off, for a rope or a
   *   branch that gives).
   *
   * Result: the base plan for the act's whole duration. It writes the whole
   * posture. Each stance is the static multi-contact posture nearest the one
   * before that puts every hold on its target within the joint ranges; a limb
   * that changes its hold lifts clear of both places, and the body moves
   * between stances on a minimum-jerk trajectory in joint space. Its contact
   * windows are the holds, each over the stances that keep it (a hand's `grip`,
   * a foot's or knee's plant). Its events are the stances' instants, which the
   * act reports from the phases.
   *
   * Refusals:
   *
   * - `parameter` (axis `stances`): no stance; give at least one stance with its
   *   holds;
   * - `parameter` (axis `stances[i].at`): an instant that does not fall after the
   *   one before; order the stances by their instants;
   * - `parameter` (axis `stances[i].holds`): a stance with no hold; give each
   *   stance at least one hold;
   * - `parameter` (axis `stances[i].holds[j].target`): a hold on the performer's
   *   own body; name the entity whose rung, rail, branch or rope the hold
   *   takes;
   * - `reach` (axis `stances`): a hold no posture within the joint ranges puts on
   *   its target within 10 mm; bring the holds within the body's reach of one
   *   another, or add a stance between.
   *
   * Variation: none; skill and seed change nothing here, and the phases carry
   * the performer's timing.
   *
   * Source: static multi-contact postures and transition stances (Bouyarmane
   * and Kheddar 2010; Escande, Kheddar and Miossec 2013); minimum-jerk motion
   * between them (Flash and Hogan 1985).
   *
   * @param context The occurrence's context.
   * @param props The phases, the stances and whether the frame is braced.
   * @returns The base plan or findings with any admitted stance prefix.
   */
  export function hang(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IHang<string>,
  ): ReturnType<typeof baseHang> {
    return baseHang(context, props);
  }

  /**
   * Prepare the clock and support base of a hand-over-hand rope crossing.
   *
   * The signed travel is along the placed bar's +X axis. A mounted course
   * measures travel from the entered root projected onto the bar. The hooked
   * course can continue from both hands and feet holding the same fixed level
   * bar at the preceding action's natural end. It then measures travel from
   * the leading grip and retains the material contacts until their transfers.
   * The native support plan places each alternating grip and moves the foot
   * hooks separately. The performer's manner varies the move beats.
   *
   * @param context The occurrence's entry pose and staged prop readers.
   * @param route The bar, signed travel, manner and optional hanging entry.
   * @returns The prepared clock and base, or findings with any admitted traverse.
   */
  export function prepareRopeTraverse(
    context: IAutoMovieMotionHumanActionContext,
    route: IAutoMovieMotionHumanRopeTraverseRope | IAutoMovieMotionHumanBase.IHookedTraverseContinuation,
  ): ReturnType<typeof prepareBaseRopeTraverse> {
    return prepareBaseRopeTraverse(context, route);
  }

  /**
   * Measure a route before the act's phases are laid out: how long the body
   * takes to walk or run it in whole steps from the entry stance, and how many
   * steps it takes.
   *
   * Use it to size the phase a `travel` fills: give that phase the measured
   * `seconds` through `AutoMovieMotionHumanPhases.sequence`, never a guessed
   * length, because the gait decides the time.
   *
   * Inputs: `target`, the arrival frame, read at the action's start;
   * `arrivalFacing` set to `path` uses the gait's own final heading. The target
   * frame's heading sets the arrival when it is absent. `via` names the frames
   * passed on the way; `pace`, a walking or a running pace (`normal` when
   * absent); `facing`, where the chest faces while walking, along the path,
   * toward a frame or at a fixed world heading in degrees (`path` when absent);
   * `manner`, the performer's manner the gait steps in (the gait's own when
   * absent); `gait`, a styled gait's fields over the pace's own gait (walking
   * or running); `station`, a formation place to keep; `cadence`, a beat to
   * step to; `on`, a moving prop walked on; `elbows`, additional shoulder
   * abduction in [0, 30] degrees; `stride` and `armSwing`, scales of the pace's
   * step and arm swing in [0.6, 1.3] and [0, 2]; `stance`, the standing posture
   * the route sets out from instead of the entry, for an act that stands before
   * it walks (a helped person risen from a chair): the body at rest in it, both
   * feet planted on the ground where it puts them.
   *
   * Result: `seconds` from the first step to rest on the arrival frame,
   * `steps`, the heel strikes of both feet with the closing step, and
   * `lastFootfall`, the seconds to the last heel strike. The same route read by
   * `travel` from the action's start plans the same walk, so the two agree; a
   * route measured from a `stance` is the walk the gait law steps from that
   * stance, and `travel` does not take one.
   *
   * Refusals: the gait law's own: `parameter` on `stride`, `armSwing` or
   * `elbows` outside its range, and a destination it cannot reach in whole
   * steps.
   *
   * Variation: the performer's manner through the gait law.
   *
   * Source: the gait laws (`walk`, `run`), which own stepping.
   *
   * @param context The occurrence's context.
   * @param props The route.
   * @returns The route's measure or measured prefix with the original findings.
   */
  export function route(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IRouteMeasure,
  ): ReturnType<typeof baseRoute> {
    return baseRoute(context, props);
  }

  /**
   * Walk or run a route between two instants of the act: standing still at the
   * entry until `from`, stepping from `from`, and at rest on the arrival frame
   * from the route's end to the phases' end.
   *
   * Use it as the base of an act that moves the body across the floor (a carry
   * to a table, a sidestep along cover). Measure the route with `route` first
   * and size the travel's phase from it.
   *
   * Inputs: the route (`target`, `arrivalFacing`, `via`, `pace`, `facing`,
   * `manner`, `gait`, `station`, `cadence`, `on`, `elbows`, `stride`,
   * `armSwing`, as `route` takes them), with the target read at `from`;
   * `phases`, the act's phases, which the base lasts; `from`, the instant the
   * first step starts; `to`, the instant by which the body has arrived; `pass`,
   * a frame stood on at an instant: the walk to it from `from`, a still hold on
   * it until `pass.at`, and the walk on to `target` from `pass.at`, as `route`
   * with `pass` measures the two legs.
   *
   * Result: the entry posture held until `from`, then the gait law's walk or
   * run shifted to start at `from`, its feet's midpoint arriving on the
   * target's floor point, and from the arrival a quiet stand (`stand`) entered
   * on the walk's last state: the feet keep their last plants while the pelvis
   * settles over them and sways. Its events (each heel strike, `lastFootfall`,
   * `arrive`) and contact windows move with the walk; a foot planted from the
   * walk's start stays planted from the act's start, and one planted at the
   * walk's end stays planted to the act's end. The walk's defaults and the
   * walk's and the stand's variations are reported.
   *
   * Refusals: `base` (axis `base`) when the body was not entered standing;
   * `parameter` (axis `from`) when the route takes longer than the window from
   * `from` to `to`, with the latest second `from` may open at as the feasible
   * maximum, or no feasible value when even the act's start is too late (fix:
   * size the travel's phase by `route`); with `pass`, `parameter` on `pass.at`
   * when the first leg takes longer than `from` to `pass.at`, and on `to` when
   * the second takes longer than `pass.at` to `to`; `route`'s refusals; the
   * gait law's own refusals.
   *
   * Variation: the performer's manner through the gait law; the stand's sway
   * after the arrival, as `stand` varies it.
   *
   * Source: the gait laws (`walk`, `run`), which own stepping; the quiet stance
   * after it as `stand` cites it.
   *
   * @param context The occurrence's context.
   * @param props The route, the phases and the window.
   * @returns The prepared base or a playable route prefix with the original findings.
   */
  export function travel<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ITravel<Instant>,
  ): ReturnType<typeof baseTravel<Instant>> {
    return baseTravel<Instant>(context, props);
  }

  /**
   * A transition onto the floor: the body goes down from standing, kneeling or
   * crouched over the hands through floor postures at the act's instants, and
   * lies or sits in the last one to the act's end.
   *
   * Use it as the base of an act that gets down: lying on the back, face down
   * or on a side, or sitting on the floor with the legs long, crossed or folded
   * to one side. Name the route the way people get down (VanSant 1988, Phys
   * Ther 68:185, codes the components of the reverse rise): to lie on the back
   * sit down onto the floor and roll back (`sit`, `supine`); to lie face down
   * kneel, go onto hands and knees and lower forward (`kneel`, `quadruped`,
   * `prone`); to lie on a side lie on the back, then roll onto it. A body
   * already lying is turned over by `AutoMovieMotionHumanPose.keys` with lying
   * keys, not by this transition.
   *
   * Inputs: `phases`; `from`, the instant the body starts down; `route`, the
   * floor postures in order, each with the instant it is reached at; the last
   * is the position held.
   *
   * Result: the whole posture at every second. Each floor posture is a set of
   * joint angles and a whole-body tilt, passed through in joint space on
   * minimum-jerk progress between the instants. At every second the lowest
   * collider rests on the floor. Entered standing, the feet keep their place
   * while the body goes down to the first posture, each fitted to its own
   * bearing sole socket; the pelvis then stays over the first landing, or its
   * entry place when already low. Rolling onto a side turns about the long axis
   * with the lower heel held. A folded sitting folds its legs over the last
   * stage. The contact windows are the lying or sitting supports from the
   * arrival on, the feet pivoting until the first stage's release, and the
   * leaning hand of a side sitting. The plan's `base` is lying, or seated for a
   * sitting position. No event, no defaults.
   *
   * Refusals: `parameter` (axis `route`) for an empty route or one that ends in
   * a posture on the way (`sit`, `kneel`, `quadruped`); `base` (axis `base`)
   * when the body enters lying, seated or hanging.
   *
   * Variation: none of its own; the phases time the stages.
   *
   * Source: the floor-rise components (VanSant 1988); minimum-jerk motion
   * (Flash and Hogan 1985); the postures' angles are provisional.
   *
   * @param context The occurrence's context.
   * @param props The phases, the start and the route.
   * @returns The prepared floor transition or its route or entry finding.
   */
  export function lieDown<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ILieDown<Instant>,
  ): ReturnType<typeof baseLieDown<Instant>> {
    return baseLieDown<Instant>(context, props);
  }

  /**
   * Moves the body between a raised support's edge seat and lying on its face.
   *
   * Use it to lie on a bed, sofa or bench, or to sit up on its edge. Use
   * {@link lieDown} or {@link getUp} for a transition to or from the floor. Name
   * the prop and its edge seat. The receiving `surface` affordance is level,
   * with its length along local +Z and its head end at -Z. It must fit the
   * stature plus 0.05 m and the shoulder span plus both upper arm radii and
   * 0.10 m. The clearances are provisional.
   *
   * `position` defaults to `supine`. With `rise` absent or false, the body
   * leaves the seat at `from`, reaches the side at the first `at` instant and,
   * for `supine`, reaches the back at the second. With `rise` true, the body
   * leaves the named lying position and reaches the seated pose in the reversed
   * order. The named instants are on the act's phases.
   *
   * The returned base lasts as long as the phases and reports seat and lying
   * contact windows. The body follows the receiving face as it moves. The shape
   * uses VanSant's floor-rise components (1988), with provisional joint angles.
   * Skill and seed affect the result through the caller's phases. The base
   * itself makes no draws and emits no events.
   *
   * @param context The occurrence, including its entry posture and supports.
   * @param props The receiving prop, posture route and named phase instants.
   * @returns The base ending lying or seated, or the entry, route or material
   *   finding and any completed stage.
   */
  export function lieOn<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ILieOn<Instant>,
  ): ReturnType<typeof baseLieOn<Instant>> {
    return baseLieOn<Instant>(context, props);
  }

  /**
   * Rolls forward or backward on the floor and returns to standing.
   *
   * Use it for one full turn over the back, with no flight. The body bends down
   * from both planted feet until `tucked`, turns 360° until `rolled` and stands
   * at `risen`. The named seconds come from the act's phases and must increase
   * in that order after `from`. The direction defaults to forward along the
   * entry heading. Use `lieDown` to stay on the floor.
   *
   * The tuck's joint angles are provisional. In the turn, the floor is read
   * against bone centres and the travel comes from integrating the height of
   * those centres around the roll. The plan reports the two foot windows and
   * the back and seat contacts. The base emits no events. Seed and skill can
   * vary its phases through the caller's clock.
   *
   * Skill and seed change nothing here.
   *
   * @param context The occurrence and the entry on two planted feet.
   * @param props The act's phases, arrival instants and turn direction.
   * @returns The prepared roll through standing, or its phase or entry finding.
   */
  export function roll<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IRoll<Instant>,
  ): ReturnType<typeof baseRoll<Instant>> {
    return baseRoll<Instant>(context, props);
  }

  /**
   * Rolls a lying body sideways about its long axis on the floor.
   *
   * Give a positive whole number of half turns or a floor point toward the
   * named side. A point selects the nearest half turn, with the optional end
   * position deciding the parity. Each half turn travels half the perimeter
   * of the chest's cross-section. The arms extend overhead and the lowest
   * collider follows the floor as the supporting part changes. Manner, skill
   * and seed vary the half turns' provisional timing.
   *
   * @param context The occurrence and its lying entry posture.
   * @param props The rolling side, counted or placed destination and manner.
   * @returns The phases, lying base and roll part, or the entry, destination
   *   or roll fitting finding with the admitted hold when it was prepared.
   */
  export function prepareLogRoll(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanLogRoll,
  ): ReturnType<typeof prepareBaseLogRoll> {
    return prepareBaseLogRoll(context, props);
  }

  /**
   * Prepares a complete crawl along the performer's entry heading.
   *
   * Start standing, kneeling or crouched. `kind: "knees"` is the default and
   * travels on the hands, knees and tucked toes. `"bear"` holds the knees above
   * the floor and travels on the hands and toes. Both move in diagonal pairs
   * and end kneeling or crouched respectively. `"inchworm"` folds onto the
   * hands, alternates planting the hands out and the feet in, and ends
   * standing. Use {@link crabWalk} to travel chest-up.
   *
   * `count` defaults to three cycles and rounds to the nearest whole number.
   * The rounded count must be at least one. The diagonal cycle is provisionally
   * 1.2 seconds for a 0.93 m hip, scaled by the square root of relative hip
   * height. `manner` changes the tempo, and skill and seed vary the tempo when
   * requested. The crawl pattern determines the footprints and `count` fixes
   * the cycles. Use `balance` to request a correction between named instants.
   *
   * The part supplies its end in seconds, posture and contact windows. It names `down`
   * and numbered liftoff and touchdown events for each limb. An inchworm also
   * names its plank and folded stances and final rise.
   *
   * The diagonal gait follows Patrick, Noah and Yang (2009).
   *
   * @param context The occurrence with its entry posture and prepared body.
   * @param props The crawl kind, cycle count, manner and optional balance.
   * @returns The crawl, lasting its own clock, with the base it ends on.
   * @throws {Error} `base` on `base` for an entry outside
   *   standing, kneeling and crouched. Start on one of those bases. `parameter`
   *   on `count` if it rounds below one. Give at least one cycle. The inchworm
   *   also refuses a stance the body cannot bear on. Use a body that can fit
   *   the placed supports.
   */
  export function crawl(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCrawl.IParams,
  ): ReturnType<typeof prepareHumanCrawl> {
    return prepareHumanCrawl(context, props);
  }

  /**
   * Counts the whole strides of a chest-up crawl before timing its travel.
   *
   * A stride is at most 0.18 times the performer's stature. Divide the XZ
   * length of the displacement, in entry-local metres, by that limit and round
   * up. The result is at least one, including when staying in place. Skill and
   * seed do not affect this count.
   *
   * No refusal; skill and seed change nothing here.
   *
   * @param context The occurrence whose body supplies the stature.
   * @param to The displacement in the performer's entry frame. Y is ignored.
   * @returns The stride count.
   */
  export function crabCycles(
    context: IAutoMovieMotionHumanActionContext,
    to: IAutoMovieVector3,
  ): number {
    return baseCrabCycles(context, to);
  }

  /**
   * Crawls chest-up with opposite hands and feet stepping together.
   *
   * `to` is an XZ displacement in the performer's entry frame, in metres.
   * `lead` defaults to `feet`. Set `backbend` to extend the chest and reverse
   * the head, available when the body can extend far enough. The pelvis height
   * defaults to 0.22 statures and must be at least 0.10 statures and at most
   * 0.60 times the hip height. Use {@link crabCycles} to time the travel phase
   * for the displacement. The named instants must increase.
   *
   * The base writes the posture and four limb goals, and reports the plant
   * windows. It emits no events. Skill and seed can vary its timing through the
   * caller's phases. The diagonal sequence follows Hildebrand (1965) and the
   * travel uses minimum-jerk progress (Flash and Hogan, 1985).
   *
   * @param context The occurrence with its body and entry posture.
   * @param props The travel, posture choices and act's named instants.
   * @returns The composed base through arrival or the height, reach or clock finding.
   */
  export function crabWalk<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ICrabWalk<Instant>,
  ): ReturnType<typeof baseCrabWalk<Instant>> {
    return baseCrabWalk<Instant>(context, props);
  }

  /**
   * Settle onto the hands and feet, then prepare a timed chest-up crawl.
   *
   * The displacement sets the number of whole strides. Use one duration draw
   * for all of them and keep the resulting stride count for the contact clock.
   *
   * @param context The occurrence with its body and entry posture.
   * @param props The entry-local displacement and posture options.
   * @param timing The settle and stride durations.
   * @returns The phases and base through arrival, or the route finding.
   */
  export function prepareCrabWalk(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCrabWalk.IParams,
    timing: IAutoMovieMotionHumanBase.ICrabWalkTiming,
  ): ReturnType<typeof prepareTimedCrabWalk> {
    return prepareTimedCrabWalk(context, props, timing);
  }

  /**
   * Choose where the displayed entry joins a floor-rise route.
   *
   * The back-facing half of a lying turn is supine. A lying posture at or
   * beyond a quarter turn from the back uses the prone route. Low entries
   * join it after the hands and knees stance. The seated route starts with a
   * seat bearing on the floor and brings both feet into support.
   *
   * @param context The occurrence's displayed entry.
   * @returns The route's starting posture.
   * @throws {Error} As {@link getUp} refuses its entry.
   */
  export function floorRiseEntry(
    context: IAutoMovieMotionHumanActionContext,
  ): ReturnType<typeof readFloorRiseEntry> {
    return readFloorRiseEntry(context);
  }

  /**
   * A transition from the floor to standing. The body rises through stances
   * at the act's instants from lying, kneeling, crouched or floor-seated.
   *
   * Use it as the base of an act that gets up off the floor. Name the stances
   * the way adults rise (VanSant 1988, Phys Ther 68:185): symmetrically from
   * the back through sitting and a squat (`sit`, `squat`, `stood`), or by a
   * full rotation, rolling over to face the floor, the palms pressed beside the
   * chest, onto the hands and knees and through a half kneel (`prone`,
   * `palmsDown`, `quadruped`, `halfKneel`, `stood`); from the front, the knees
   * or a crouch start further along that rotation. Read whether a lying body
   * lies on its back with `AutoMovieMotionHumanPose.lain`.
   *
   * Inputs: `phases`; `from`, the instant the body starts up; `route`, the
   * stances in order, each with the instant it is reached at, the last `stood`;
   * `lead`, the foot that steps ahead into a half kneel (the right when
   * absent).
   *
   * Result: the whole posture at every second, from the support planner: each
   * stance rests on what its posture bears on (the seat, the heels and both
   * hands while sitting up; the feet in the squat and standing; the front
   * prone; the front and both palms pressing; the hands, knees and toes on the
   * hands and knees; the trailing knee and both feet in the half kneel), its
   * key the whole-body fit nearest its posture with those parts on the floor
   * and the centre of mass over them. A new support is placed before an old one
   * lets go, the body is carried between keys about a support both hold, and
   * its colliders rest on the floor at every instant. A rise from the back that
   * rolls over turns half about the vertical, so the head stays where it lay.
   * The contact windows are the stances' supports. The plan's `base` is
   * standing. No event, no defaults.
   *
   * Refusals: `base` (axis `base`) when the entry is outside the supported floor
   * stances, including a seat on a prop; `parameter` (axis `route`) for a route
   * that does not end `stood`; and what the support planner refuses.
   *
   * Variation: none of its own; the phases time the stances.
   *
   * Source: the floor-rise components (VanSant 1988); support transfer before
   * release (Bouyarmane and Kheddar's multi-contact planning); the postures'
   * angles are provisional.
   *
   * @param context The occurrence's context.
   * @param props The phases, the start, the route and the leading foot.
   * @returns The base plan.
   * @throws {Error} `base` or `parameter`, as above.
   */
  export function getUp<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IGetUp<Instant>,
  ): ReturnType<typeof baseGetUp<Instant>> {
    return baseGetUp(context, props);
  }

  /**
   * Get from standing beside a car's open door onto its seat, leg first.
   *
   * Enter standing beside the door, facing about the seat's way. The trailing
   * foot steps beside the sill at `pivot` and pivots on its ball while the
   * leg nearer the car goes in over the sill (`leadIn`). The pelvis lands on
   * the seat at `seated`, and the trailing leg swings in as the pelvis turns
   * to the seat's heading (`swung`, the end). Each foot ends on the rest the
   * seat declares on its side, or free for the action after to place. The
   * hand away from the door takes the seat's declared handhold as the pelvis
   * comes down. The head ducks under the opening's top throughout: the
   * spine, chest, neck and head each flex by a share of their remaining
   * range wherever the crown would come within 0.03 m of the top.
   *
   * Most drivers enter leg first (26 of 30 in Chateauroux and Wang 2010); the
   * buttocks reach the seat 1.2 to 1.9 s after the descent begins (Komaris et
   * al. 2020). The base ends seated on the car's seat. Skill and seed change
   * nothing.
   *
   * @param context The standing occurrence beside the door.
   * @param props The seat and the door's opening.
   * @returns The entry's clock and its base part.
   * @throws {Error} `reach` on `aperture` for an opening
   *   narrower than the chest, or so low that the crown stays above its top
   *   with the bowing joints flexed to the end of their range; each reports
   *   the size it needs.
   */
  export function carEntry(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTravelCar.IParams,
  ): ReturnType<typeof prepareBaseCarEntry> {
    return prepareBaseCarEntry(context, props);
  }

  /**
   * Ride a moving support seated on it: a car, a bicycle or a horse.
   *
   * Enter seated on the support's seat, as `sitDown` on it leaves the body.
   * The seated posture is carried rigidly with the support for `duration`
   * seconds, turning, leaning and pitching as it does, so the pelvis keeps
   * its place on the seat. With `seat` the pelvis instead stays on that
   * moving point of the support, such as a saddle on a horse's trunk. Each
   * foot named in `feet` stays on its moving rest, a pedal on its crank or a
   * stirrup, and `placeFeet` first acquires those rests over 0.6 s. Each hand
   * named in `hands` reaches its grip, rein or rim by 0.6 s and follows it,
   * the trunk leaning as far as the hands need. `rising` posts to a trot once
   * a stride, and `equestrian` adds saddle-relative strides, jumps or a look
   * back.
   *
   * The clock is one fixed `riding` span of `duration` seconds, which the
   * manner does not scale. A skilled rider's hands set off together; a
   * novice's take the left grip and then the right, and the seed varies each
   * reach's time.
   *
   * @param context The seated occurrence on the support.
   * @param props The support, the seconds and the seat, feet and hands.
   * @returns The ride's clock and base part, or the duration, entry or support
   *   findings with any completed ride preparation.
   */
  export function seatedRide(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanRide.IParams,
  ): ReturnType<typeof prepareBaseSeatedRide> {
    return prepareBaseSeatedRide(context, props);
  }

  /**
   * Bear the body on sequential stances and solve the transfer between them.
   *
   * Each stance supplies its supports, its arrival event and the seconds of
   * its move. A limb leaving one contact to take another lifts and sets down
   * on the support sequence's own keys. `eventsOf` can add named instants
   * from those keys before the balance window resolves its event boundaries.
   *
   * @param context The occurrence and its entry pose.
   * @param props The stances, balance and optional ending base.
   * @returns The prepared supports and the sequence's end in seconds.
   */
  export function support(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISupportStances,
  ): ReturnType<typeof baseSupport>;

  /**
   * Bear the body on any of its parts, each over its own window, through keyed
   * postures.
   *
   * Use it to lean on a wall, vault, mantle, crawl, hold a plank or an exercise.
   * For a body carried by hand and foot holds use `hang`; for walking use
   * `AutoMovieMotionHumanStep.locomote`; for a held load add
   * `AutoMovieMotionHumanCustody.carry`.
   *
   * Fits the active contacts together at each posture key and contact boundary.
   * A fixed brace with no posture keys holds its fitted pose for the full window.
   * Between two contacts on the same part, a swing key moves the point up by
   * `lift` over the higher endpoint. Fitted keys are interpolated in joint space.
   * A fixed sole or palm stays on its material point while the body moves.
   * A pivot foot turns about a fixed heel or ball. A self-contact keeps the
   * palm or foot point in the named bone's frame as that part moves. A
   * relative pose goal uses the same fit and playback without bearing contact.
   * An included angle on a posture key is fitted on that key with its contacts.
   * Other changing targets can drift between keys, so author suitable keys
   * where precise placement matters. Static balance checks the projection of the
   * centre of mass against the bearing contacts at each fitted key. Explicit
   * friction coefficients are admitted for stationary horizontal supports.
   *
   * Cases: a lean on a wall, counter or rail (forearm or back contact, `ends:
   * "leaning"`); a vault, mantle or handspring (hand contacts, `balance:
   * "free"`); a plank, push-up or wall sit (one key per stop); work under a
   * car (back contact); a pommel or beam hold.
   *
   * Result: a root and joint tracks over the phases; each support has its own
   * contact window and action-local `supportN.start` and `supportN.end` events,
   * numbered in declaration order from one. Posture keys publish their named
   * instants. An authored `ends` is retained. Skill and seed change nothing.
   *
   * Modeled on towr `d6c6787`, `variables/nodes_variables_phase_based.h`:
   * phase-based contacts. Source: multi-contact stances (Bouyarmane and Kheddar
   * 2010).
   *
   * @param context The occurrence's context.
   * @param props The phases, contacts, postures and balance.
   * @returns The prepared part or the authored findings. `parameter` on `contacts` when an
   *   interval has no support, on `contacts[i].end` for a reversed or empty window,
   *   or on `keys[i].time` for a repeated or out-of-order key. `reach` on
   *   `contacts[i].target` when the contacts cannot be fit together. `base` on
   *   `balance` when the mass leaves the supports, or on `contacts[i].friction`
   *   when a coefficient cannot be applied in the stated balance mode.
   */
  export function support<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISupport<Instant>,
  ): ReturnType<typeof baseSupport<Instant>>;
  export function support<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISupport<Instant> | IAutoMovieMotionHumanBase.ISupportStances,
  ): ReturnType<typeof baseSupport<Instant>> {
    return baseSupport<Instant>(context, props);
  }

  /**
   * Go down from standing onto the hands and knees.
   *
   * Use it before `crawl`, `tumble` or a prone act. To lie on the back or a side
   * use `lieDown`; to kneel use `kneelDown`.
   *
   * The feet roll onto their toes, the knees take weight, and the hands land
   * at `palms`. The hips settle over the supports at `end` in the entry heading.
   *
   * The part publishes foot, palm and knee contacts and events `palms` and
   * `down`. It ends `crouched`.
   * It reports no defaults. Skill and seed change nothing.
   *
   * Modeled on Cheetah-Software `c71c5a1`, `FSM_State_RecoveryStand.cpp`: keyed
   * whole-body transitions.
   *
   * @param context The occurrence's context.
   * @param props The phases, the instants and the posture reached.
   * @returns The prepared part or the finding for the entry, clock or floor support.
   */
  export function crawlDown<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ICrawlDown<Instant>,
  ): ReturnType<typeof prepareBaseCrawlDescent<Instant>> {
    return prepareBaseCrawlDescent(context, props);
  }

  /**
   * Spin a lying body around a bearing point on level ground.
   *
   * A vertical spin holds the entry shape and rotates on the named part,
   * the back when no part is named. Its angular speed returns to zero at
   * the authored end. Each whole turn publishes `turn1`, `turn2` and so on.
   *
   * Modeled on JoltPhysics `7f019b7`, `Jolt/Physics/Ragdoll/Ragdoll.h`: a posed
   * body rolling on its contacts.
   *
   * @param context The occurrence's context.
   * @param props The phases, axis, turns, window, shape and ground.
   * @returns The prepared part or the findings for the entry, axis, shape or clock.
   */
  export function tumble<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ITumble<Instant>,
  ): ReturnType<typeof prepareBaseTumble> {
    return prepareBaseTumble(context, props);
  }

  /**
   * Slide on a body part until friction stops the body.
   *
   * Use it for a baseball slide, a tackle or a fall that carries on. For one
   * sliding foot use `AutoMovieMotionHumanFoot.slide`; for runners or a board use
   * `glide`.
   *
   * The body travels `v² / (2 μ g)` along its velocity and stops after `v / (μ g)`
   * seconds, then rests through `end`. The joints keep the entry posture unless a part
   * over it writes them.
   *
   * Cases: a feet-first base slide (`seat`); a head-first slide (`front`); a
   * slide tackle (a hip).
   *
   * The displayed entry bears on the selected part on level ground. With an
   * `approach`, the prepared body first meets that part at `start`, and the
   * slide carries the incoming horizontal velocity. The bearing remains
   * through the slide and subsequent rest.
   * The events are `slide` and `stopped`. The seated or lying base is retained.
   * It reports no defaults. Skill and seed change nothing.
   *
   * Modeled on bullet3 `d3afe76`, `btSequentialImpulseConstraintSolver.h`: Coulomb
   * sliding friction.
   *
   * @param context The occurrence's context.
   * @param props The phases, part, window, velocity and friction.
   * @returns The prepared part.
   * @throws {Error} `base` when the entry lacks the
   *   requested ground bearing; `parameter` for nonpositive friction,
   *   out-of-plane velocity, or a window shorter than the friction stop.
   *   A prepared approach must reach the declared part without passing through
   *   the ground earlier.
   */
  export function slide<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISlide<Instant>,
  ): ReturnType<typeof prepareBaseBodySlide<Instant>> {
    return prepareBaseBodySlide(context, props);
  }

  /**
   * Glide on moving deck sites or along a path on worn runners.
   *
   * Deck feet follow their own sites. Runner travel passes through the path
   * points in order, with `speed` as a cap over the authored window. A stop
   * puts the feet back on plants. Each stroke publishes `push<n>` when it
   * starts, and its foot releases during the return. Turns lean inward by
   * the motorcycle balance law applied to the lateral acceleration.
   *
   * @throws {Error} `base` for a nonstanding or
   *   unplanted entry, `affordance` for a missing runner site, `reach` for
   *   an infeasible crouch, or `parameter` for an invalid path or clock.
   */
  export function glide<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IGlide<Instant>,
  ): ReturnType<typeof baseGlide<Instant>> {
    return baseGlide(context, props);
  }

  /**
   * Continue weightless drift and optionally brake at a fixed rail.
   *
   * Use it in a spacecraft or under water at neutral buoyancy. For a flight
   * under gravity use `AutoMovieMotionHumanFlight`.
   *
   * An airborne or immersed entry drifts with its entering translation rate.
   * The joints hold the displayed shape, and a declared spin turns that shape
   * uniformly over the phase clock. Free drift retains the entry medium.
   *
   * For a catch, give one stationary prop site whose +X is the rail's hinge
   * axis. At `catch.start` the airborne performer's displayed palm must meet
   * the site in unspun drift, and the root's velocity must be tangent to the
   * hinge arc within film resolution. The pose pivots around that grip with
   * constant angular deceleration and stops at `catch.end`. The grip lasts
   * through the act and ends on a hanging base. `catch` and `stopped` are
   * emitted at the two instants. Skill and seed change nothing.
   *
   * Source references are Newton's first law and Godot's fixed hinge model
   * (`8bcb7986`, `modules/godot_physics_3d/joints/godot_hinge_joint_3d.cpp`).
   *
   * @param context The occurrence's context.
   * @param props The phases, the push, the catch and the spin.
   * @returns The prepared part or the entry, clock or catch finding, with any
   *   free drift that was prepared before the catch.
   */
  export function coast<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ICoast<Instant>,
  ): ReturnType<typeof prepareBaseFreeCoast<Instant>> {
    return prepareBaseFreeCoast(context, props);
  }

  /**
   * Pump from a moving swing seat using its published turning instants.
   *
   * The trunk leans back and the knees extend on the forward half swing.
   * They reverse on the backward half. Establish any named chain grips before
   * the pump. The seat continues to carry the rider after pumping.
   *
   * @returns The pump or findings about a nonseated entry,
   *   `participant` for a missing swing cycle, `reach` for an absent entry
   *   grip, or `parameter` for an invalid lean or window.
   */
  export function pump<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IPump<Instant>,
  ): ReturnType<typeof basePump> {
    return basePump<Instant>(context, props);
  }

  /**
   * Swing a fixed body shape about stationary horizontal grips.
   *
   * Use `prepareSwing` when the period determines the phases. For a swing on a
   * rope that lands on a spot use `AutoMovieMotionHumanFlight.swing`; for hanging
   * still use `hang`; for hand-over-hand travel use `climb`.
   *
   * The displayed entry sits at the requested turning angle, or `draw` takes
   * it there along a controlled minimum-jerk arc before `start`. The rigid
   * pendulum then swings at its measured period. With `release` the hands
   * let go at the final phase boundary.
   *
   * Result: every channel over `[from, to]`; a grip window per hand; events
   * `bottom1`, `bottom2` and on, and `release`. It ends `hanging`, or `airborne`
   * after a release. It reports no defaults. Skill and seed change nothing.
   *
   * Modeled on drake `a09e193`, `examples/acrobot/acrobot_plant.h`: an
   * under-actuated body swung about a bar.
   *
   * @param context The occurrence's context.
   * @param props The phases, grips, amplitude, window, release and shapes.
   * @returns The prepared swing or the grip, amplitude, shape or clock findings.
   */
  export function swing<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISwing<Instant>,
  ): ReturnType<typeof prepareBaseHangingSwing> {
    return prepareBaseHangingSwing(context, props);
  }

  /** A hanging pendulum bound to the body and its stationary grips. */
  export interface IPreparedSwing {
    /** Seconds for one complete swing, there and back. */
    period: number;

    /** Place the prepared swing on a clock with the selected draw and release. */
    place<Instant extends string>(
      window: IAutoMovieMotionHumanBase.ISwingWindow<Instant>,
    ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>;
  }

  /**
   * Bind a hanging pendulum before its measured period is used to time phases.
   *
   * Its grip axis and the displayed body's mass distribution fix the period.
   * `place` keeps those measurements and admits the grips through the ending
   * second, then builds the chosen draw and passive swing on the caller's clock.
   *
   * @param context The athlete's displayed entry on the bar.
   * @param props The stationary holds and amplitude in degrees.
   * @returns The measured period and checked placement stage, or the grip finding.
   */
  export function prepareSwing(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureSwing,
  ): IAutoMovieResult<IPreparedSwing, IAutoMovieMotionError, null> {
    const swing: ReturnType<typeof prepareBaseHangingSwingPlan> = prepareBaseHangingSwingPlan(context, props, 0);
    if (!swing.success) return swing;
    const planned: typeof swing.value = swing.value;
    return {
      ...swing,
      value: {
        period: planned.profile.period,
        place: (window) => placeBaseHangingSwing(context, window, () => ({ success: true, value: planned })),
      },
    };
  }

  /**
   * Read a hanging swing's period and the hips' greatest speed for this body.
   *
   * Use it to time the phases `swing` takes. The inputs are `swing`'s own.
   *
   * The result gives seconds and metres per second from the displayed
   * body's mass distribution. Skill and seed change nothing.
   *
   * Modeled on drake `a09e193`, `examples/pendulum/pendulum_plant.h`. Source: the
   * physical pendulum's period (Landau and Lifshitz, Mechanics, §11).
   *
   * @param context The occurrence's context.
   * @param props The grips and the amplitude.
   * @returns The measure or the refusal for the base, amplitude or hinge.
   */
  export function measureSwing(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureSwing,
  ): ReturnType<typeof measureBaseHangingSwing> {
    return measureBaseHangingSwing(context, props);
  }

  /**
   * Place a ladder, branch, hand-over-hand or vertical rope course on an authored window.
   *
   * Use `measureClimb` to size the window. For a ladder, a positive rung
   * count ascends and a negative one descends. Hands take the selected rungs
   * or rails, and a landing transfer uses the rails.
   * A tree descent needs both entry feet on the same named branch. A
   * hand-over-hand route starts hanging on its first fixed hold. Each new
   * hold publishes a `move<n>` event. Give both hands to ladder, branch and
   * overhead courses.
   *
   * A rigid vertical rope or pole takes signed travel in metres. Climb with
   * both hands, or select one hand and lock both feet to carry the body during
   * each regrip. A descent starts from the displayed support state. The
   * vertical course ends hanging at the requested height. When the bar uses
   * `ropeTranslation`, enter already hanging on that bar. Every contact is
   * carried at the bar's film second, including a hold before or after the
   * authored changes of station.
   *
   * @throws {Error} `affordance` for an unsupported
   *   course, `reach` for an unreachable hold, or `parameter` for an invalid
   *   window or one shorter than the fitted course.
   */
  export function climb<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IClimb<Instant>,
  ): ReturnType<typeof prepareBaseClimb<Instant>> {
    return prepareBaseClimb(context, props);
  }

  /**
   * Measure the fitted course's duration and number of changes of hold.
   *
   * Use the returned seconds as the minimum window for `climb`.
   * Returns the same course refusal as `climb` when it cannot be fitted.
   */
  export function measureClimb(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureClimb,
  ): IAutoMovieMotionHumanBase.IClimbMeasure {
    return measureBaseClimb(context, props);
  }

  /**
   * Prepare a rigid vertical anchor's horizontal constant-velocity motion.
   *
   * Give the returned reader directly to the prop's `motion`. `climb` can
   * then stage in the entered bar's frame and carry the result for every
   * film second. Opaque prop callbacks cannot certify this kind of travel.
   *
   * @param props The anchor's frame at film second zero and its world velocity.
   * @returns A pure reader of the prop's frame at a film second, or the frame
   *   or velocity finding.
   */
  export function ropeTranslation(
    props: IAutoMovieMotionHumanBase.IRopeTranslation,
  ): ReturnType<typeof prepareBaseRopeTranslation> {
    return prepareBaseRopeTranslation(props);
  }

  /**
   * Swim a stroke along a path or in place, on the water or under it.
   *
   * Read the seconds from `measureSwim`. Enter the water with
   * `AutoMovieMotionHumanFlight.arc`; to float without a stroke use `coast`
   * without a push or a catch; to wade use `AutoMovieMotionHumanStep.locomote` with water.
   *
   * A crawl or butterfly path uses the entered heading and the stroke's hip
   * depth, and its natural distance per cycle. Waypoints advance along that
   * straight line, with the last point at a whole stroke cycle.
   *
   * Cases: any stroke of `IAutoMovieMotionHumanSwim.Kind`; treading water
   * (`treadWater`, no path); straight surface travel with `frontCrawl` or
   * `butterfly` and a path.
   * Butterfly uses a declared horizontal water plane and the fixed V50
   * cadence. It emits numbered `armEntry`, `armPull`, `armPush`,
   * `armRecovery`, `kickDown1_`, `kickUp1_`, `kickDown2_` and `kickUp2_`
   * phase cues.
   *
   * Result: every channel over `[from, to]`; no contact window; events `stroke1`,
   * `stroke2` and on at each cycle. It ends `immersed`. It reports no defaults.
   * Skill scales the speed and the stroke length; a seed changes the rate.
   *
   * Modeled on dm_control `6139572`, `dm_control/suite/swimmer.py`: a body propelled
   * through a fluid. Source: Craig and Pendergast 1979 (stroke rate and length).
   *
   * @param context The occurrence's context.
   * @param props The phases, stroke, path, cycles, water and window.
   * @returns The prepared part or findings with any admitted swimming prefix.
   *   `base` on `water` means no water lies
   *   under the body: give its height; `parameter` on `to` shorter than the swim,
   *   with the earliest second: end it later; `parameter` on butterfly's
   *   effective `tempo` outside [1, 1].
   *   Path requests require an immersed entry, an explicit water height, and
   *   waypoints admitted by the surface crawl or butterfly stroke.
   */
  export function swim<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.ISwim<Instant>,
  ): ReturnType<typeof prepareBaseSwim<Instant>> {
    return prepareBaseSwim(context, props);
  }

  /**
   * Read how many cycles a swim takes and its seconds for this body.
   *
   * Use it to time the phases `swim` takes. The inputs are `swim`'s own. Skill
   * scales the seconds; a seed changes the rate.
   * Butterfly requires effective tempo 1.
   *
   * Modeled on dm_control `6139572`, `dm_control/suite/swimmer.py`.
   *
   * @param context The occurrence's context.
   * @param props The stroke, path, cycles and water.
   * @returns The measure, or why it cannot be taken: `base` on `water` when no
   *   water lies under the body, or `parameter` on `cycles` below 1.
   *   A path is measured against the immersed crawl or butterfly stroke's
   *   distance, and every waypoint must follow the entered stroke heading.
   */
  export function measureSwim(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBase.IMeasureSwim,
  ): IAutoMovieMotionHumanBase.ISwimMeasure {
    return measureBaseSwim(context, props);
  }

}
