import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { ISeatBack as IPrepareSeatedMaterialSeatBack } from "./ISeatBack";

/**
 * Fitted seat and optional named backrest.
 */
export interface ISeat {
  /**
   * Named receiving seat face.
   */
  support: IAutoMovieMotionHumanContactWindow.ISupport;
  /**
   * World vertical component of the entry bearing face's normal.
   */
  vertical: number;
  /**
   * Measure both sides where they project onto the receiving seat.
   */
  bearing(
    posture: IAutoMovieMotionHumanPosture,
    t?: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanContactWindow.IMaterial | undefined, IAutoMovieMotionError, null>;
  /**
   * The separate finite backrest when the seat declares one.
   */
  back?: IPrepareSeatedMaterialSeatBack;
}
