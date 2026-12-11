import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionContactFreedomCylinder,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { runDirection } from "./runDirection";

/**
 * A path freedom as the cylinder it is at one `t`, in closed form: the
 * run is the line through the frame's origin along its +X, `length` long and
 * centred there; the contact's nearest point on it (its projection, clamped
 * to the run's ends) gives the slide left to each end, and the run's
 * direction, carried into the hand's frame, is the axis the hand rolls
 * about. Every planner reads the cylinder, never the path.
 * A fixed run's world direction is computed once.
 */
export function prepareHumanContactFreedomResolved(
  length: number,
  run: IAutoMovieRigidTransform | IHumanFrameReader["at"],
): (
  t: number,
  contact: IAutoMovieVector3,
  hand: IAutoMovieQuaternion,
) => IAutoMovieResult<IAutoMovieMotionContactFreedomCylinder, IAutoMovieMotionError, null> {
  const half: number = length / 2;
  function resolve(
    origin: IAutoMovieVector3,
    direction: IAutoMovieVector3,
    contact: IAutoMovieVector3,
    hand: IAutoMovieQuaternion,
  ): IAutoMovieMotionContactFreedomCylinder {
    const along: number = Math.min(
      half,
      Math.max(
        -half,
        AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(contact, origin),
          direction,
        ),
      ),
    );
    return {
      type: "cylinder",
      axis: AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(hand),
        direction,
      ),
      slide: { back: along + half, ahead: half - along },
    };
  }
  if (typeof run !== "function") {
    const origin: IAutoMovieVector3 = { ...run.position };
    const direction: IAutoMovieVector3 = runDirection(run.rotation);
    return (_t: number, contact: IAutoMovieVector3, hand: IAutoMovieQuaternion): ReturnType<ReturnType<typeof prepareHumanContactFreedomResolved>> =>
      ({ success: true, value: resolve(origin, direction, contact, hand) });
  }
  return (t: number, contact: IAutoMovieVector3, hand: IAutoMovieQuaternion): ReturnType<ReturnType<typeof prepareHumanContactFreedomResolved>> => {
    const placed: ReturnType<typeof run> = run(t);
    if (!placed.success) return placed;
    const frame: IAutoMovieRigidTransform = placed.value;
    return { ...placed, value: resolve(frame.position, runDirection(frame.rotation), contact, hand) };
  };
}
