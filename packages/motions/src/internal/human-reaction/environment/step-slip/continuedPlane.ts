import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  STEP,
} from "../../../action-placement/human-segment-clock/STEP";
import { UP } from "../../../reference-frames/UP";
import { REFINEMENT_RADIANS } from "./REFINEMENT_RADIANS";
import { clockRefusal } from "./clockRefusal";
import { entryRefusal } from "./entryRefusal";
import { planeRefusal } from "./planeRefusal";

/** Reuse the outgoing ground frame after admitting an adjacent two-sole slide. */
export function continuedPlane(
  entry: IAutoMovieMotionHumanEntryState,
  requested: IAutoMovieRigidTransform,
  duration: number,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const from: IAutoMovieMotionHumanEntryState.IFrom | undefined = entry.from;
  if (from === undefined)
    return entryRefusal("a sliding entry needs a preceding placed action", entry.time, requested.position);
  if (from.offset + from.motion.end !== entry.time ||
    Math.min(from.motion.end, duration) < 2 * STEP)
    return clockRefusal("the sliding actions must meet at the preceding action's end with a pose-rate window on each side", duration, entry.time, requested.position);

  const left: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    entry.supports.find(({ part }: IAutoMovieMotionHumanEntryState.ISupport): boolean => part === "leftFoot");
  const right: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    entry.supports.find(({ part }: IAutoMovieMotionHumanEntryState.ISupport): boolean => part === "rightFoot");
  if (entry.supports.length !== 2 || left?.kind !== "bear" || right?.kind !== "bear" ||
    left.support.kind !== "ground" || right.support.kind !== "ground" ||
    left.support.frame === undefined || right.support.frame === undefined)
    return entryRefusal("a sliding entry needs both soles bearing on a fixed inclined plane", entry.time, requested.position);

  const plane: IAutoMovieRigidTransform = left.support.frame;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    plane.rotation,
    UP,
  );
  for (const frame of [right.support.frame, requested]) {
    const direction: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      UP,
    );
    const separation: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(frame.position, plane.position),
      normal,
    );
    if (AutoMovieEngineVector3.dot(direction, normal) < Math.cos(REFINEMENT_RADIANS) ||
      Math.abs(separation) > AutoMovieEngineFilmTolerance.REFINEMENT)
      return planeRefusal("a sliding entry needs the same fixed bearing plane", frame, entry.time, requested.position);
  }
  return { success: true, value: plane };
}
