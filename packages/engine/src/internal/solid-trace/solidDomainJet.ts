import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { solidDomainContains } from "./solidDomainContains";

export function solidDomainJet(
  surface: IAutoMovieSolidSurface,
  u: number,
  v: number,
): IAutoMovieResult<IAutoMovieSolidSurface.IJet | null, IAutoMovieGeometryError, null> {
  if (!solidDomainContains(surface, u)) return { success: true, value: null };
  const sampled = surface.jet(u, v);
  if (!sampled.success) return sampled;
  const value = sampled.value;
  const rows = [value.p, value.u, value.v, value.uu, value.uv, value.vv];
  const copied: AutoMovieVector3Tuple[] = [];
  for (const row of rows) {
    if (row.length !== 3)
      return refuseGeometry("surface", "A surface jet row does not contain three coordinates.");
    copied.push([row[0], row[1], row[2]]);
  }
  return {
    ...sampled,
    value: {
      p: copied[0]!,
      u: copied[1]!,
      v: copied[2]!,
      uu: copied[3]!,
      uv: copied[4]!,
      vv: copied[5]!,
    },
  };
}
