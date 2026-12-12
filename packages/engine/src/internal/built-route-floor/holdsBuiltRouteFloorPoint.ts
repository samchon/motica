import type {
  AutoMovieRingPlacement,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import type { IBuiltRouteFloorCut } from "./IBuiltRouteFloorCut";

/**
 * Is the plan point on the surface and outside every obstacle? Rims of the
 * surface and of its holes and flights belong to the surface, as the ground
 * query reads them; an obstacle's rim is off it.
 */
export function holdsBuiltRouteFloorPoint(
  floor: Pick<IBuiltRouteFloor, "placeOuter" | "cuts">,
  point: IAutoMovieVector3,
): boolean {
  if (floor.placeOuter(point.x, point.z) === "outside") return false;
  return floor.cuts.every((cut: IBuiltRouteFloorCut): boolean => {
    const placement: AutoMovieRingPlacement = cut.place(point.x, point.z);
    return cut.rimmed ? placement !== "inside" : placement === "outside";
  });
}
