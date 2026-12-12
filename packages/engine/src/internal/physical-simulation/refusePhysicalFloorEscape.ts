import type {
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import { refusePhysicalSimulation } from "./refusePhysicalSimulation";

/** Report the escaped collider against the same physical floor used to admit it. */
export function refusePhysicalFloorEscape(
  floor: IAutoMoviePhysicalSimulationInput.IInput["floorBounds"],
  bounds: IAutoMoviePhysicalShapeBounds.IResult,
  body: string,
  bone: string,
  shape: string,
  filmTime: number,
): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
  return refusePhysicalSimulation({
    kind: "floor-domain",
    path: "$input.floorBounds",
    value: bounds,
    expected: `X in [${floor.min.x}, ${floor.max.x}] m and Z in [${floor.min.z}, ${floor.max.z}] m`,
    reason: `${body}/${bone}/${shape} leaves the physical floor at ${filmTime} s.`,
    fix: "Cover the collider's trajectory with the floor bounds or correct that trajectory.",
    location: { subject: body, filmTime },
  });
}
