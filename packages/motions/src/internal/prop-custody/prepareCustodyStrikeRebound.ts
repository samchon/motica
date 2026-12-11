import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyDeflect,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { UP } from "../reference-frames/UP";
import { prepareCustodyImpactFrame } from "./prepareCustodyImpactFrame";

/** Resolve a prop's authored bounce from one incoming approach and contact normal. */
export function prepareCustodyStrikeRebound(
  context: IAutoMovieMotionHumanActionContext,
  reader: IAutoMovieMotionHumanPropReader,
  effector: IAutoMovieMotionHumanCustody.StrikeEffector,
  aim: IAutoMovieMotionHumanCustodyDeflect,
  time: number,
  hand?: AutoMovieHumanSide,
): IAutoMovieResult<IRebound, IAutoMovieMotionError, null> {
  const film: number = context.offset + time;
  const restitution: number | undefined =
    aim.restitution ?? reader.prop.body?.restitution;
  if (restitution === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "aim.restitution",
      value: reader.prop.subject,
      reason: "the prop has no normal restitution",
      fix: "give the deflection or the prop a restitution between zero and one",
    }, film);
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "aim.restitution", restitution,
    { kind: "range", minimum: 0, maximum: 1, unit: "" },
  );
  if (!admitted.success) return admitted;
  const span: number = Math.min(film / 2, 1e-4);
  const read: ReturnType<NonNullable<typeof reader.flightApproach>> | undefined =
    span > 0 ? reader.flightApproach?.(film, film - span) : undefined;
  if (read?.success === false) return withContactWarnings(read, admitted);
  const approach: IAutoMovieMotionHumanPropReader.IFlightApproach | undefined = read?.value;
  if (approach === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "time",
      value: time,
      reason: "the prop has no incoming flight at the strike",
      fix: "place the strike while an earlier launch is still in flight",
    }, film), admitted, read);
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.subtract(
      approach.frame.position,
      approach.before.position,
    ),
    1 / span,
  );
  const contact: ReturnType<typeof prepareCustodyImpactFrame> =
    prepareCustodyImpactFrame(context, effector, time, hand);
  if (!contact.success) return withContactWarnings(contact, admitted, read);
  const impact: IAutoMovieRigidTransform = contact.value;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    impact.rotation,
    UP,
  );
  const toward: number = AutoMovieEngineVector3.dot(velocity, normal);
  if (toward >= 0)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "effector",
      value: effector.type,
      reason: "the prop is not traveling into the effector's outward face",
      fix: "face the effector's contact surface into the incoming flight",
    }, film, impact.position), admitted, read, contact);
  // Bullet btSequentialImpulseConstraintSolver::restitutionCurve (d3afe761)
  // reverses the incoming normal speed and scales that component by restitution.
  const value: IRebound = {
    frame: approach.frame,
    impact,
    velocity: AutoMovieEngineVector3.addScaled(
      velocity,
      normal,
      -(1 + restitution) * toward,
    ),
  };
  return withContactWarnings({ ...contact, value }, admitted, read);
}

interface IRebound {
  frame: IAutoMovieRigidTransform;
  velocity: IAutoMovieVector3;
  impact: IAutoMovieRigidTransform;
}
