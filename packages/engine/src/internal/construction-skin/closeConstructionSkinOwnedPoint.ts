import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

/**
 * Replay an owned original tip through its value owner.
 *
 * No physical jet is invented for it.
 */
export function closeConstructionSkinOwnedPoint(
  surface: IAutoMovieSolidSurface,
  station: number,
): ReturnType<NonNullable<IAutoMovieSolidSurface["point"]>> {
  if (surface.point === undefined)
    return refuseGeometry(
      "surface",
      "An owned original cap requires its surface Point0 reader.",
      { path: "$input.surface.point", value: surface.name },
    );
  return surface.point(station, 0);
}
