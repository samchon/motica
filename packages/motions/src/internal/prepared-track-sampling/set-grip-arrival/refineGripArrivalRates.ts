import {
  AutoMovieEnginePhysicalRotationVector,
  AutoMovieEngineQuaternion,
  AutoMovieEngineSolidVector,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareClosePreparedLimb } from "../prepareClosePreparedLimb";
import { preparePlacePreparedBone } from "../preparePlacePreparedBone";
import { prepareReadPreparedLimb } from "../prepareReadPreparedLimb";
import { prepareReadPreparedScalar } from "../prepareReadPreparedScalar";
import type { IGripArrivalRates } from "./IGripArrivalRates";

/** Stages the closed-form display of the wrist on the two sides of its tangent. */
export function refineGripArrivalRates(
  context: IAutoMovieMotionHumanActionContext,
  track: IAutoMovieMotionHumanPreparedLimb,
  posture: IAutoMovieMotionHumanPosture,
  next: IAutoMovieMotionHumanPosture,
  point: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  velocity: IAutoMovieVector3,
  closed: number,
  elapsed: number,
  rates: IGripArrivalRates,
): IGripArrivalRates {
  const { body } = context;
  const limb: AutoMovieHumanLimb = track.limb;
  const parentAt: ReturnType<typeof preparePlacePreparedBone> =
    preparePlacePreparedBone(body, body.chains[limb]!.parent!);
  const close: ReturnType<typeof prepareClosePreparedLimb> =
    prepareClosePreparedLimb(body, limb);
  const read: ReturnType<typeof prepareReadPreparedLimb> =
    prepareReadPreparedLimb(body, limb);
  const swivel: number = prepareReadPreparedScalar(track.swivel)(closed);
  const twist: number = prepareReadPreparedScalar(track.twist)(closed);
  const closureParent: IAutoMovieRigidTransform = parentAt(posture);
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    read(closureParent, close(closureParent, { position: point, rotation, swivel, twist })).rotation,
  );
  // Linearize the projected pose close to the closure, as EnginePhysics
  // linearizes a projected joint. Use a smaller angular stencil to stay
  // near the active joint limits at the forward probe.
  const perturb: number = Math.sqrt(Number.EPSILON);
  const nextParent: IAutoMovieRigidTransform = parentAt(
    next,
  );
  const position: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    point,
    velocity,
    elapsed,
  );
  const nextSwivel: number = swivel + elapsed * rates.swivel;
  const nextTwist: number = twist + elapsed * rates.twist;
  function sample(s: number, t: number): IAutoMovieVector3 {
    const q: IAutoMovieQuaternion = read(
      nextParent,
      close(nextParent, { position, rotation, swivel: s, twist: t }),
    ).rotation;
    return AutoMovieEnginePhysicalRotationVector.log(
      AutoMovieEngineQuaternion.multiply(q, inverse),
    );
  }
  const error: IAutoMovieVector3 = sample(nextSwivel, nextTwist);
  const ds: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.subtract(
      sample(nextSwivel + perturb, nextTwist),
      sample(nextSwivel - perturb, nextTwist),
    ),
    1 / (2 * perturb),
  );
  const dt: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.subtract(
      sample(nextSwivel, nextTwist + perturb),
      sample(nextSwivel, nextTwist - perturb),
    ),
    1 / (2 * perturb),
  );
  const ss: number = AutoMovieEngineVector3.dot(ds, ds);
  const st: number = AutoMovieEngineVector3.dot(ds, dt);
  const tt: number = AutoMovieEngineVector3.dot(dt, dt);
  const rhs: [number, number] = [
    -AutoMovieEngineVector3.dot(ds, error),
    -AutoMovieEngineVector3.dot(dt, error),
  ];
  // Project the attitude error onto the two displayed angular derivatives.
  // When only one rotational constraint is active, one channel suffices.
  const correction: readonly [number, number] | null =
    AutoMovieEngineSolidVector.solve2(ss, st, st, tt, rhs);
  if (correction !== null)
    return {
      swivel: rates.swivel + correction[0] / elapsed,
      twist: rates.twist + correction[1] / elapsed,
    };
  if (tt >= ss && tt > 0)
    return { ...rates, twist: rates.twist + rhs[1] / (tt * elapsed) };
  return ss > 0
    ? { ...rates, swivel: rates.swivel + rhs[0] / (ss * elapsed) }
    : rates;
}
