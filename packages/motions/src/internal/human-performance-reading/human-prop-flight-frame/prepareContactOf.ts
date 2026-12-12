import {
  AutoMovieEngineAir,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanPropOutcome,
  IAutoMovieMotionPropLaunch,
  IAutoMovieProjectile,
  IAutoMovieProjectileContinue,
  IAutoMovieProjectileState,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareRest as humanPropOutcomePrepareRest } from "../../prop-flight/human-prop-outcome/prepareRest";
import { prepareOriginFrame } from "./prepareOriginFrame";
import { prepareStruckFrame } from "./prepareStruckFrame";

/**
 * Place the contact on the film clock and express the displayed rest relative
 * to what it struck.
 */
export function prepareContactOf(
  self: IHumanPerformanceState,
  sphere: IAutoMovieMotionPropLaunch["sphere"],
): (
  meeting: IAutoMovieMotionHumanPropOutcome.IMeeting,
  projectile: IAutoMovieProjectile,
  zero: number,
  outcome: IAutoMovieProjectileContinue.IOutcome | undefined,
) => IAutoMovieMotionHumanPropFlight.IContact {
  const origin: ReturnType<typeof prepareOriginFrame> =
    prepareOriginFrame(sphere);
  return (
    meeting: IAutoMovieMotionHumanPropOutcome.IMeeting,
    projectile: IAutoMovieProjectile,
    zero: number,
    outcome: IAutoMovieProjectileContinue.IOutcome | undefined,
  ): IAutoMovieMotionHumanPropFlight.IContact => {
    const state: IAutoMovieProjectileState = AutoMovieEngineAir.prepareProjectile(
      projectile,
    )(meeting.hit.time);
    const world: IAutoMovieRigidTransform = origin(
      humanPropOutcomePrepareRest(state, outcome),
      state.rotation!,
    );
    const carrier: IAutoMovieRigidTransform | undefined = prepareStruckFrame(
      self,
      meeting.struck,
    )(zero + meeting.hit.time);
    return {
      struck: meeting.struck,
      point: meeting.hit.point,
      normal: meeting.hit.normal!,
      velocity: state.velocity,
      offset:
        carrier === undefined
          ? world
          : AutoMovieEngineRigidTransform.prepareRelative(carrier)(world),
      outcome: outcome?.kind ?? "stick",
    };
  };
}
