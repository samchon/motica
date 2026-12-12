import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
  IAutoMovieViewAxisJet,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { owner } from "./owner";

/**
 * Frame jet of an unchanged common-source interval.
 *
 * Returns `null` at a layer-defined boundary.
 */
export function actual(
  a: IAutoMovieLoftChain.ILayer,
  b: IAutoMovieLoftChain.ILayer,
  station: number,
  parameter?: IAutoMovieConstructionOutlineParameter,
): IAutoMovieResult<IAutoMovieViewAxisJet.IJet | null, IAutoMovieGeometryError, null> {
  const owned = owner(a, b);
  if (!owned.success) return owned;
  const axis = owned.value;
  if (axis === null) return { success: true, value: null };
  const jet: IAutoMovieViewAxisJet.IJet | null = axis.jet!(station, parameter);
  if (jet === null)
    return refuseGeometry("surface",
      `Retained axis has no analytic frame jet at station ${station} mm`,
      { path: "$input.station", value: station },
    );
  return { success: true, value: jet };
}
