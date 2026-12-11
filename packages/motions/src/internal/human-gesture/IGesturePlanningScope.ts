import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffort,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IGestureBase } from "./IGestureBase";
import type { IAdmittedGesture } from "./IAdmittedGesture";
import type { IGestureStrokeInput } from "./IGestureStrokeInput";
import type { IMovingGestureArm } from "./IMovingGestureArm";

/**
 * What a gesture plan is built from.
 */
export interface IGesturePlanningScope {
  /**
   * The action's context.
   */
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGesture.IParams>;

  /**
   * The action's parameters.
   */
  p: IAutoMovieMotionHumanGesture.IParams;

  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The Effort's modifiers.
   */
  mods: IAutoMovieMotionHumanEffort.IModifiers;

  /**
   * The stroke's cycles (`gestureAdmit`).
   */
  cycles: IAdmittedGesture["cycles"];

  /**
   * A bow's depth, degrees (`gestureAdmit`).
   */
  depth: IAdmittedGesture["depth"];

  /**
   * The moving hands (`gestureAdmit`).
   */
  sides: IAdmittedGesture["sides"];

  /**
   * The body under the gesture at its start.
   */
  at0: IAutoMovieMotionHumanPosture;

  /**
   * Each moving hand, in the hands' order.
   */
  moving: readonly IMovingGestureArm[];

  /**
   * A moving hand's stroke input at a second.
   *
   * @param base The posture under the hand.
   * @param side The hand.
   * @param point The moving target at this instant, initially its entry point.
   * @returns The stroke input.
   */
  input: (
    base: IAutoMovieMotionHumanPosture,
    side: AutoMovieHumanSide,
    point?: IAutoMovieVector3,
  ) => IGestureStrokeInput;

  /** Read the moving target at a film second during arm preparation. */
  aim?: ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]>;

  /** The shared clock for the base and the active gesture. */
  phases: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant>;

  /** Whether this gesture owns the clock and can grow its span by tempo. */
  stretches: boolean;

  /**
   * The plan's events.
   */
  events: IAutoMovieMotionHumanActionPlan["events"];

  /** The skill ranges read while preparing the free stroke. */
  variations: readonly IAutoMovieMotionHumanVariation.IUse[];

  /**
   * The physical window.
   */
  window: IAutoMovieMotionHumanBalance.Window;

  /**
   * The body under the gesture.
   */
  base: IGestureBase;

  /**
   * The direct bones the gesture's kind claims.
   */
  direct: readonly AutoMovieHumanoidBone[];

  /**
   * The channels the gesture claims from its carrier or the parts beneath it.
   */
  claimed: AutoMovieMotionHumanChannel[];

  /**
   * Whether the body under the gesture is parts prepared beneath it, with no
   * carrier: the gesture writes only the channels it claims.
   */
  layered: boolean;
}
