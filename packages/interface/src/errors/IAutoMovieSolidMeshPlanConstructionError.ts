import type { IAutoMovieGeometryError } from "./IAutoMovieGeometryError";

/** Any other planning failure, such as an invalid constraint. */
export interface IAutoMovieSolidMeshPlanConstructionError extends IAutoMovieGeometryError {
  /** Discriminant: the constraints or chart admit no plan. */
  readonly type: "construction";
}
