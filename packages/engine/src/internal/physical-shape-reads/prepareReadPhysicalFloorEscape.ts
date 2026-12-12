import type {
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { preparePhysicalShapeBounds } from "../physical-bounds/preparePhysicalShapeBounds";

/** Read a shape's actual world bounds when they leave the declared floor area. */
export function prepareReadPhysicalFloorEscape(
  shape: IAutoMoviePhysicalShape,
  floor: IAutoMoviePhysicalSimulationInput.IInput["floorBounds"],
): (pose: IAutoMovieRigidTransform) => IAutoMoviePhysicalShapeBounds.IResult | null {
  const boundsOf = preparePhysicalShapeBounds(shape);
  return (pose) => {
    const bounds = boundsOf(pose);
    return bounds.min.x >= floor.min.x &&
      bounds.max.x <= floor.max.x &&
      bounds.min.z >= floor.min.z &&
      bounds.max.z <= floor.max.z
      ? null
      : bounds;
  };
}
