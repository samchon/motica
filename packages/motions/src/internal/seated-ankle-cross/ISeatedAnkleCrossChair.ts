import type { IAutoMoviePhysicalShape, IAutoMovieRigidTransform } from "@automovie/interface";

/** A stationary chair's actual local colliders and film placement. */
export interface ISeatedAnkleCrossChair {
  readonly shapes: readonly IAutoMoviePhysicalShape[];
  readonly frame: IAutoMovieRigidTransform;
}
