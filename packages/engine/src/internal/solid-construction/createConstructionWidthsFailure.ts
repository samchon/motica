import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IAutoMovieResult, IAutoMovieGeometryError } from "@automovie/interface";

export function createConstructionWidthsFailure(reason: string): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
  return refuseGeometry("construction", reason);
}
