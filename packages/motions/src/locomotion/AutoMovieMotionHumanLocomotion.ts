import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAidWalk,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanGait,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanWalkFacingYaw,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanNavigation,
} from "../authoring/AutoMovieMotionHumanNavigation";
import { prepareMobilityPlan } from "../internal/door-traversal/scene-mobility/prepareMobilityPlan";
import { HumanAidWalk } from "../internal/mobility-aids/support-steps/HumanAidWalk";
import {
  prepareHumanCrouchedTravel,
} from "../internal/travel-actions/prepareHumanCrouchedTravel";
import {
  prepareHumanNavigatedTravel,
} from "../internal/travel-actions/prepareHumanNavigatedTravel";
import {
  prepareHumanRouteWithStop,
} from "../internal/travel-actions/prepareHumanRouteWithStop";
import {
  prepareHumanSideShuffle,
} from "../internal/travel-actions/prepareHumanSideShuffle";
import {
  prepareHumanTravelAction,
} from "../internal/travel-actions/prepareHumanTravelAction";
import {
  prepareHumanTurnInPlace,
} from "../internal/travel-actions/prepareHumanTurnInPlace";

/**
 * Level-floor starts, stops, turns and changes of travel direction.
 *
 * Pass a template and its parameters to `AutoMovieMotionHumanChain.play`.
 */
export namespace AutoMovieMotionHumanLocomotion {
  /**
   * Walk through authored support stations with a cane, crutch or walker.
   *
   * Stage the same aid with `prepareAidTrack`. The support contacts and
   * actor's grip use the timing of each authored station in seconds.
   * A station's `brace` sets the aid down at `aidPlantN` before loading it
   * at `aidLoadN`, then carries the same grip through both footfalls and
   * unloads it at `aidUnloadN`.
   *
   * @param context The performer, aid and stations.
   * @returns The prepared gait with its foot, grip and aid contacts.
   * @mechanics delegated
   */
  export function aidWalk(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanAidWalk>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    return prepareMobilityPlan(context, HumanAidWalk, HumanAidWalk.plan(context));
  }

  /**
   * Prepare the rigid staging track that accompanies an aided walk.
   *
   * @param start The aid's world frame at entry.
   * @param params The corresponding walk's aid and stations.
   * @param offset Film second of action time zero, zero when omitted.
   * @returns The aid's frame at a film second.
   */
  export function prepareAidTrack(
    start: IAutoMovieRigidTransform,
    params: IAutoMovieMotionHumanAidWalk,
    offset: number = 0,
  ): IAutoMovieResult<IAutoMovieMotionHumanAidWalk.Track, IAutoMovieMotionError, IAutoMovieMotionHumanAidWalk.Track | null> {
    return HumanAidWalk.track(start, params, offset);
  }

  /** A fixed travel window on the action clock. */
  export interface IWindow {
    /**
     * Seconds allowed for the motion to settle, positive.
     * @exclusiveMinimum 0
     */
    seconds: number;

    /** Seconds at the entry before movement, 0 when omitted. */
    wait?: number;

    /** Extra seconds after the deadline, 0 when omitted. */
    hold?: number;
  }

  /** Level travel from the standing entry to the last supplied ground point. */
  export interface ITravel
    extends IWindow,
      Pick<
        IAutoMovieMotionHumanStep.IMeasureLocomote,
        "speed" | "face" | "stride" | "armSwing" | "elbows" | "profile"
      > {
    /** Walk, run forward or move backward facing independently of travel. */
    mode: "walk" | "run" | "backpedal";

    /** Ordered ground points after the entry, in world metres. */
    path: readonly [IAutoMovieVector3, ...IAutoMovieVector3[]];

    /**
     * Heading during travel. Omission selects path facing. For backpedal,
     * path facing keeps the entry yaw.
     */
    facing?:
      | "path"
      | IAutoMovieMotionHumanWalkFacingYaw
      | IAutoMovieMotionFrameTargetWorld;
  }

  /** A walk on a prepared horizontal navigation mesh. */
  export interface INavigate
    extends
      Omit<ITravel, "mode" | "path">,
      AutoMovieMotionHumanNavigation.IWalkPath {}

  /** A stepped turn about the entry stance. */
  export interface ITurnInPlace extends IWindow {
    /**
     * Final heading, in degrees about world +Y from +Z, or a fixed world
     * point whose position sets the bearing from the entry root.
     */
    facing:
      | IAutoMovieMotionHumanWalkFacingYaw
      | IAutoMovieMotionFrameTargetWorld;
  }

  /** One sideways step and follow at an authored cadence. */
  export interface ISideShuffle {
    /** Lateral stance displacement in world metres, with zero vertical component. */
    travel: IAutoMovieVector3;

    /**
     * Seconds from the nearer foot's lift to its plant, positive.
     * @exclusiveMinimum 0
     */
    leadSeconds: number;

    /**
     * Seconds from that plant to the following foot's plant, positive.
     * @exclusiveMinimum 0
     */
    followSeconds: number;

    /** Seconds to hold the final stance, 0 when omitted. */
    hold?: number;
  }

  /** A walk with an authored pelvis lowering during travel. */
  export interface ICrouchWalk
    extends
      IWindow,
      Pick<IAutoMovieMotionHumanBase.IRoute, "target" | "via" | "arrivalFacing"> {
    /** Mean pelvis displacement during the gait, negative, in hip heights. */
    pelvis: number;

    /** A walking pace, slow when omitted. */
    pace?: IAutoMovieMotionHumanGait.WalkPace;
  }

  /** A route with one timed intermediate stop before the final destination. */
  export interface IRouteWithStop
    extends Pick<
      IAutoMovieMotionHumanBase.IRoute,
      "target" | "via" | "arrivalFacing" | "pace"
    > {
    /** Floor frame reached and held before departure on the second leg. */
    stop: IAutoMovieMotionFrameTarget;

    /**
     * Seconds allowed for the first leg and its stop, positive.
     * @exclusiveMinimum 0
     */
    firstSeconds: number;

    /**
     * Seconds allowed for the second leg and its final stance, positive.
     * @exclusiveMinimum 0
     */
    secondSeconds: number;
  }

  /**
   * Start from rest, travel the authored route and settle at the destination.
   *
   * A bend over 90 degrees stops at its waypoint. Path-facing travel then
   * steps into the outgoing heading before departing. An out-and-back route
   * makes a 180-degree reversal this way. A numeric backpedal speed above
   * the body's backward walk limit selects a run. Named backpedal paces walk.
   *
   * In walk mode, choose a body profile for toddler, child, older adult,
   * prosthetic, pregnancy or obesity gait. Omitting speed uses the cohort's
   * comfortable pace. The plan cites the gait measurements it uses.
   * Stage the body with the proportions and resting posture of the performer.
   *
   * All windows are fixed action seconds. `move` opens the travel window
   * and `hold` marks its deadline. Foot events and ground contacts come
   * from the gait. A stand can take over at the end.
   *
   * @param context The occurrence and its level, planted standing entry.
   * @returns The prepared travel and its final standing hold.
   * @throws {Error} `base` for an incompatible entry,
   *   `parameter` for a nonpositive window or a gait outside its range,
   *   `parameter` on `end` when settlement is later than the deadline, and
   *   `reach` on a blocked route, as the stepping command reports.
   *   A profile can also refuse on its cohort axis or on `profile` when
   *   selected for a run or backpedal.
   * @mechanics delegated
   */
  export function travel(
    context: IAutoMovieMotionHumanActionContext<ITravel>,
  ): ReturnType<typeof prepareHumanTravelAction> {
    return prepareHumanTravelAction(context);
  }

  /**
   * Walk the route returned by a prepared obstacle-clearance mesh.
   *
   * Query the mesh once for `from` and `to`, then step its waypoints with
   * {@link travel}. Place the performer at `from` and include the gait's
   * lateral clearance when preparing the mesh. The resulting motion uses
   * the same windows and gait events as an authored route. A failed route can
   * play its continuous prefix and publish `routeLimit` at the terminal stance.
   * A short authored window can end that prefix sooner, on the same route.
   * An unavailable prefix holds the entered pose. Both retain the route findings.
   *
   * @param context The occurrence with its prepared mesh and floor endpoints.
   * @returns The prepared walk around obstructions on the mesh.
   * @throws {Error} Inherits {@link travel}'s refusal
   *   for an incompatible standing entry or authored travel window.
   * @mechanics delegated
   */
  export function navigate(
    context: IAutoMovieMotionHumanActionContext<INavigate>,
  ): ReturnType<typeof prepareHumanNavigatedTravel> {
    return prepareHumanNavigatedTravel(context);
  }

  /**
   * Change heading with steps in place and hold the final stance.
   *
   * The turn starts at `move` and settles by `hold` in fixed action seconds.
   * A turn emits the gait's foot events and `arrive`. An unchanged heading
   * holds the entry pose. A stand can take over at the end.
   *
   * @param context The occurrence and its level, planted standing entry.
   * @returns The prepared turn and its contacts, or the original entry,
   *   timing or support findings and any playable prefix.
   * @mechanics delegated
   */
  export function turnInPlace(
    context: IAutoMovieMotionHumanActionContext<ITurnInPlace>,
  ): ReturnType<typeof prepareHumanTurnInPlace> {
    return prepareHumanTurnInPlace(context);
  }

  /**
   * Move sideways and recover the original stance without crossing feet.
   *
   * The foot nearer the direction of travel moves first. The other lifts
   * at `follow` and closes the step at `step1`. These timings are fixed
   * action seconds. Use a positive hold to show the completed stance before
   * the end. A stand can take over at the end.
   *
   * @param context The occurrence and its planted standing entry on level ground.
   * @returns The prepared shuffle with separate plants for the two feet,
   *   or the entry, phase or travel findings.
   * @mechanics delegated
   */
  export function sideShuffle(
    context: IAutoMovieMotionHumanActionContext<ISideShuffle>,
  ): ReturnType<typeof prepareHumanSideShuffle> {
    return prepareHumanSideShuffle(context);
  }

  /**
   * Walk low during travel and settle back into a standing stance.
   *
   * The authored negative pelvis displacement replaces the ordinary vertical
   * oscillation. The gait eases into and out of that displacement at its
   * own starts and stops. It places footsteps between the route's floor
   * frames and emits `arrive` by the `hold` deadline. The route frames
   * are read when `move` opens. A stand can take over at the end.
   *
   * @param context The occurrence with its standing entry and low route.
   * @returns The prepared crouch-walk and its contacts, or the original pelvis,
   *   clock and route findings with any playable prefix.
   * @mechanics delegated
   */
  export function crouchWalk(
    context: IAutoMovieMotionHumanActionContext<ICrouchWalk>,
  ): ReturnType<typeof prepareHumanCrouchedTravel> {
    return prepareHumanCrouchedTravel(context);
  }

  /**
   * Travel to an intermediate floor frame, stop, and depart at a fixed cue.
   *
   * The first leg passes `via` and settles at `stop`. Its remaining
   * seconds hold that stance. `resume` opens the second leg from there,
   * and `arrive` marks the final destination. Frame headings set each
   * arrival unless `arrivalFacing` selects the path. The gait numbers
   * footfalls across both legs. A stand can take over at the end.
   *
   * @param context The occurrence, standing entry, route and fixed leg deadlines.
   * @returns The prepared two-leg route, or the original entry, gait or
   *   timing findings with the admitted route prefix.
   * @mechanics delegated
   */
  export function routeWithStop(
    context: IAutoMovieMotionHumanActionContext<IRouteWithStop>,
  ): ReturnType<typeof prepareHumanRouteWithStop> {
    return prepareHumanRouteWithStop(context);
  }
}
