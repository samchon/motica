import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IAutoMovieResult, IAutoMovieGeometryError } from "@automovie/interface";

/** Refuse a foot reading with its reason. */
export function solidSharedCurveRefuseFoot(reason: string): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
  return refuseGeometry("construction", reason);
}
