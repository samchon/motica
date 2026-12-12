import {
  AutoMovieEngineGravity,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
  IAutoMovieMotionPropLaunch,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareHumanCustodyRebound } from "../prop-custody/prepareHumanCustodyRebound";
import { prepareHumanCustodyReboundBall } from "../prop-custody/prepareHumanCustodyReboundBall";
import type { IReboundContact } from "./place-human-rebound/IReboundContact";
import { prepareHumanPerformanceHand } from "./prepareHumanPerformanceHand";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Fit a planned one-floor rebound between the actual displayed attachments. */
export function placeHumanRebound(
  self: IHumanPerformanceState,
  prop: IAutoMovieMotionHumanProp,
  launch: IAutoMovieMotionPropLaunch,
  aim: IAutoMovieMotionPropLaunch.IRebound,
  { subject, from, to, shown }: IReboundContact,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const receiver: IAutoMovieRigidTransform =
    prepareHumanPerformanceHand(self, subject, aim.side)(to);
  const returned: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(receiver)(aim.grip);
  const sphere: IAutoMovieMotionPropLaunch.ISphere | undefined = launch.sphere;
  const origin: IAutoMovieVector3 = sphere === undefined
    ? shown.position
    : AutoMovieEngineRigidTransform.preparePoint(shown)(sphere.centre);
  const destination: IAutoMovieVector3 = sphere === undefined
    ? returned.position
    : AutoMovieEngineRigidTransform.preparePoint(returned)(sphere.centre);
  const velocity: IAutoMovieVector3 | undefined = prepareHumanCustodyRebound(
    aim.floor,
    aim.restitution,
    AutoMovieEngineGravity.STANDARD,
    sphere === undefined
      ? undefined
      : prepareHumanCustodyReboundBall(prop.body, sphere)(sphere.radius),
  )(origin, destination, to - from);
  if (velocity === undefined)
    return refuseHumanMotion({
      kind: "reach",
      axis: "aim.at",
      value: aim.time,
      reason: "the displayed release or receiving grip is below the rebound surface",
      fix: "release and receive the prop above the stated level surface",
    }, from, origin);
  return { success: true, value: velocity };
}
