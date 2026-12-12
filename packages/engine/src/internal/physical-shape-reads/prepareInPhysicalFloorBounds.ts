import type {
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareReadPhysicalFloorEscape } from "./prepareReadPhysicalFloorEscape";

export function prepareInPhysicalFloorBounds(
  shape: IAutoMoviePhysicalShape,
  floor: IAutoMoviePhysicalSimulationInput.IInput["floorBounds"],
): (pose: IAutoMovieRigidTransform) => boolean {
  const escape = prepareReadPhysicalFloorEscape(shape, floor);
  return (pose: IAutoMovieRigidTransform): boolean => escape(pose) === null;
}
