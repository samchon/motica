import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { ConstructionKnownPortVector } from "./ConstructionKnownPortVector";

/*
 * No query with a collapsed tangent plane is a regular band point.
 */
export function constructionKnownPortRegular(
  jet: IAutoMovieSolidSurface.IJet,
): ReturnType<IAutoMovieSolidSurface["jet"]> {
  const normal: ConstructionKnownPortVector = [
    jet.u[1] * jet.v[2] - jet.u[2] * jet.v[1],
    jet.u[2] * jet.v[0] - jet.u[0] * jet.v[2],
    jet.u[0] * jet.v[1] - jet.u[1] * jet.v[0],
  ];
  const size: number = Math.hypot(...normal);
  if (size <= 0)
    return refuseGeometry("surface",
      "The actual known-port query has no regular tangent plane.",
    );
  return { success: true, value: jet };
}
