import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

export function solidIntersectionTraceBeyond(
  surface: IAutoMovieSolidSurface,
  u: number,
): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
  /*
   * Current borrowed surface interval, without a cached copy.
   */
  const d: [number, number] | undefined = surface.domain;
  if (d === undefined || (u >= d[0] && u <= d[1]))
    return { success: true, value: null };
  return refuseGeometry("mesh", `${surface.name}'s u ${u} lies outside its layers ${d[0]} to ${d[1]}`);
}
