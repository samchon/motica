import type { IAutoMovieGeometryQueryCamera } from "./IAutoMovieGeometryQueryCamera";
import type { IAutoMovieGeometryQueryDistance } from "./IAutoMovieGeometryQueryDistance";
import type { IAutoMovieGeometryQueryEffect } from "./IAutoMovieGeometryQueryEffect";
import type { IAutoMovieGeometryQueryFormation } from "./IAutoMovieGeometryQueryFormation";
import type { IAutoMovieGeometryQueryGround } from "./IAutoMovieGeometryQueryGround";
import type { IAutoMovieGeometryQueryPose } from "./IAutoMovieGeometryQueryPose";
import type { IAutoMovieGeometryQueryReach } from "./IAutoMovieGeometryQueryReach";

/**
 * One bounded geometry question over the current compiled production. Shot
 * times are finite nonnegative seconds; ambiguous recurring actors require an
 * explicit shot. Camera answers project roots and do not prove pixel
 * visibility.
 */
export type IAutoMovieGeometryQuery =
  | IAutoMovieGeometryQueryDistance
  | IAutoMovieGeometryQueryReach
  | IAutoMovieGeometryQueryPose
  | IAutoMovieGeometryQueryGround
  | IAutoMovieGeometryQueryFormation
  | IAutoMovieGeometryQueryEffect
  | IAutoMovieGeometryQueryCamera;

/** Named shapes of `IAutoMovieGeometryQuery`. */
export namespace IAutoMovieGeometryQuery {
  /** The `point` of the `query: "ground"` variant of `IAutoMovieGeometryQuery`. */
  export interface IGroundPoint {
    /** World X in meters. */
    x: number;

    /** World Z in meters. */
    z: number;
  }
}
