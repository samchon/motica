import type {
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationInput,
} from "@automovie/interface";

import { prepareReadPhysicalFloorEscape } from "../physical-shape-reads/prepareReadPhysicalFloorEscape";
import type { IPhysicalFloorShape } from "./IPhysicalFloorShape";

/** Bind each authored collider to the physical floor once before sampling. */
export function preparePhysicalFloorShapes(
  shapes: readonly IAutoMoviePhysicalShape[],
  floor: IAutoMoviePhysicalSimulationInput.IInput["floorBounds"],
): IPhysicalFloorShape[] {
  return shapes.map((shape): IPhysicalFloorShape => ({
    id: shape.id,
    escape: prepareReadPhysicalFloorEscape(shape, floor),
  }));
}
