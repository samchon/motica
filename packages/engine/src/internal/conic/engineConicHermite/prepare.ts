import type {
  IAutoMovieResult,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { curvature } from "../engineConicArcField/curvature";
import { end } from "../engineConicPreparation/end";

/** Prepare the rational G2 end in scalar or source-Hessian algebra. */
export function prepare<T>(
  ops: IAutoMovieConicFieldJet.IAlgebra<T>,
  a: T,
  b: T,
  r: T,
  shared: T,
): IAutoMovieResult<IAutoMovieConicHermite.IPatch<T> | null, IAutoMovieGeometryError, null> {
  const own: T = curvature(ops, a, b, r);
  return end(ops, a, b, r, shared, own);
}
