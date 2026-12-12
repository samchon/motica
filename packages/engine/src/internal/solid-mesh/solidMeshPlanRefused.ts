import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidMeshPlanConstructionError,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

/** Refuse a plan for a cause other than a triangle leaving the partition. */
export function solidMeshPlanRefused(
  failure: string | IAutoMovieResult.IFailure<null, IAutoMovieGeometryError>,
): IAutoMovieResult.IFailure<null, IAutoMovieSolidMeshPlanConstructionError> {
  const result: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> =
    typeof failure === "string" ? refuseGeometry("mesh", failure) : failure;
  const tag = (error: IAutoMovieGeometryError): IAutoMovieSolidMeshPlanConstructionError => ({ ...error, type: "construction" });
  return {
    success: false,
    value: null,
    errors: result.errors.map(tag),
    ...(result.warnings === undefined ? {} : { warnings: result.warnings.map(tag) }),
  };
}
