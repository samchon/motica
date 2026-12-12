import { AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * The conservative world bounds and exact signed distance for one shape.
 */
export interface IShapeReading {
  min: IAutoMovieVector3;
  max: IAutoMovieVector3;
  distance: AutoMovieEnginePhysics.SegmentDistance;
}
