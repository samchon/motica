import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieAnalysisSolid } from "./IAutoMovieAnalysisSolid";
import type { IAutoMovieReferenceGround } from "./IAutoMovieReferenceGround";

/**
 * Data contracts of `skyIlluminance`, the isotropic sky term shared by the
 * daylight study and the illuminance meter.
 */
export namespace IAutoMovieSkyIlluminance {
  /**
   * One plane orientation under one isotropic sky, measured at any number of
   * points.
   *
   * A point's sky illuminance is `illuminance × V`, where `V` is the fraction
   * of `count` cosine-weighted directions around `normal` that rise above
   * `ground` unblocked by a solid.
   */
  export interface IProps {
    /** World normal of the measured plane; finite and non-zero, any length. */
    normal: IAutoMovieVector3;

    /** Reference ground whose up direction is the horizon. */
    ground: IAutoMovieReferenceGround;

    /**
     * Number of hemisphere directions, a positive safe integer.
     *
     * @type int64
     * @minimum 1
     * @maximum 9007199254740991
     */
    count: number;

    /** Diffuse horizontal illuminance of the sky, in lux; at or above zero. */
    illuminance: number;

    /** Convex solids that block sky rays, in world metres. */
    solids: readonly IAutoMovieAnalysisSolid[];
  }
}
