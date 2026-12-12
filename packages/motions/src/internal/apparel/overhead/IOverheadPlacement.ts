import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { AdmitOverheadSpan } from "./AdmitOverheadSpan";
import type { IOverheadHandGap } from "./IOverheadHandGap";
import type { IOverheadPath } from "./IOverheadPath";
import type { IOverheadStops } from "./IOverheadStops";

/**
 * The fixed receiving geometry, ready before the loop is presented.
 */
export interface IOverheadPlacement {
  /**
   * The frame above the crown that determines the loop's presentation turn.
   */
  apex: IAutoMovieRigidTransform;

  /**
   * Complete the path from the presented loop and the chosen hands' gaps.
   */
  path: (start: IAutoMovieRigidTransform, handGap?: IOverheadHandGap) => IAutoMovieResult<IOverheadPath, IAutoMovieMotionError, null>;

  /** Select and certify the stop keys of an independently driven loop. */
  stops: (
    start: IAutoMovieRigidTransform,
    handGap: IOverheadHandGap,
    admit: AdmitOverheadSpan,
  ) => IAutoMovieResult<IOverheadStops, IAutoMovieMotionError, null>;
}
