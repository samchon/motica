import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSupportTransfer,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import type { ISurface } from "./ISurface";
import type { SurfaceAxis } from "./SurfaceAxis";
import { refuse } from "./refuse";

/**
 * Read a named level rectangle rigidly attached to its prop.
 */
export function surface(
  reader: IAutoMovieMotionHumanPropReader,
  target: IAutoMovieMotionHumanSupportTransfer.ISurface,
  axis: SurfaceAxis,
  start: number,
  through: number,
): IAutoMovieResult<ISurface, IAutoMovieMotionError, null> {
  const found: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    (item: IAutoMovieAffordance): boolean => item.id === target.surface,
  );
  if (
    found === undefined ||
    found.kind !== "surface" ||
    found.rides !== undefined ||
    found.frame.scale.x !== 1 ||
    found.frame.scale.y !== 1 ||
    found.frame.scale.z !== 1 ||
    found.width === undefined ||
    found.depth === undefined ||
    found.width <= 0 ||
    found.depth <= 0
  )
    return refuse(
      axis,
      target,
      "The named affordance is not a rigid rectangular surface",
      "Declare an unarticulated surface with positive width and depth",
      start,
    );
  const propFrame: IAutoMovieRigidTransform = reader.frame(start);
  const rotation: IAutoMovieRigidTransform["rotation"] =
    AutoMovieEngineQuaternion.multiply(
      propFrame.rotation,
      found.frame.rotation,
    );
  return { success: true, value: {
    axis,
    frame: (seconds: number): IAutoMovieRigidTransform => reader.frame(seconds),
    propFrame,
    rests: reader.restsThrough?.(through) ?? false,
    origin: AutoMovieEngineVector3.add(
      propFrame.position,
      AutoMovieEngineQuaternion.rotateVector(
        propFrame.rotation,
        found.frame.translation,
      ),
    ),
    rotation,
    localRotation: found.frame.rotation,
    x: found.width / 2,
    z: found.depth / 2,
  } };
}
