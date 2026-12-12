import type { IAutoMoviePhysicalProfile } from "@automovie/interface";

/** Optional colours and contact profile of a polygon drawing. */
export interface IBuildHumanPolygonOptions {
  /**
   * RGB hex overrides for matching emitted parts; omitted parts retain clay.
   */
  partColors?: Readonly<Record<string, number>>;
  /**
   * The body's contact profile, whose never-colliding segment pairs the
   * drawing declares for the placed-scene collision check
   * (`declareHumanPolygonBody`).
   */
  profile?: IAutoMoviePhysicalProfile;
}
