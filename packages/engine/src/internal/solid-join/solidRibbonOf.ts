import type {
  IAutoMovieBlendCrossJet,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

export function solidRibbonOf(
  surface: IAutoMovieSolidSurface,
  u: number,
  v: number,
  du: number,
  dv: number,
  a: number,
): IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null> {
  const sampled = surface.jet(u, v);
  return sampled.success
    ? { success: true, value: solidRibbonFromJet(sampled.value, du, dv, a) }
    : sampled;
}

/** Project a previously admitted surface jet onto the chosen rail direction. */
export function solidRibbonFromJet(
  j: IAutoMovieSolidSurface.IJet,
  du: number,
  dv: number,
  a: number,
): IAutoMovieBlendCrossJet {
  return {
    point: j.p,
    first: AutoMovieEngineSolidVector.combine([
      [a * du, j.u],
      [a * dv, j.v],
    ]),
    second: AutoMovieEngineSolidVector.combine([
      [a * a * du * du, j.uu],
      [2 * a * a * du * dv, j.uv],
      [a * a * dv * dv, j.vv],
    ]),
  };
}
