import type {
  IAutoMovieConstructionBandEdge,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector as Vector } from "../../geometry/AutoMovieEngineSolidVector";
import type { ICarrySolidBlendRailCurve } from "./ICarrySolidBlendRailCurve";

/** Compose the owner's two-jet with the boundary's chart curve. */
export function carrySolidBlendRailOn(
  surface: IAutoMovieSolidSurface,
  curve: ICarrySolidBlendRailCurve,
): IAutoMovieResult<IAutoMovieConstructionBandEdge.ILoopJet, IAutoMovieGeometryError, null> {
  const sampled = surface.jet(...curve.p);
  if (!sampled.success) return sampled;
  const j = sampled.value;
  const [du, dv] = curve.d1;
  const [ddu, ddv] = curve.d2;
  return { success: true, value: {
    p: j.p,
    d1: Vector.combine([
      [du, j.u],
      [dv, j.v],
    ]),
    d2: Vector.combine([
      [du * du, j.uu],
      [2 * du * dv, j.uv],
      [dv * dv, j.vv],
      [ddu, j.u],
      [ddv, j.v],
    ]),
  } };
}
