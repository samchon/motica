import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedLimbFold } from "./IQuadrupedLimbFold";
import type { IQuadrupedLimbRange } from "./IQuadrupedLimbRange";

/** A terminal position/direction effector using the final bar length. */
export interface IQuadrupedLimbOriented {
  /**
   * Read the proximal-three root-to-ankle band at a relative fold, degrees. A
   * degenerate or unrepresentable carriage throws RangeError.
   */
  range: (fold: number) => IQuadrupedLimbRange;

  /** Prepare the lower resultant once for fits that compare possible roots. */
  prepare: (fold: number) => IQuadrupedLimbFold;

  /**
   * Convert a terminal endpoint to its ankle target, metres in model space.
   * Nonplanar points throw RangeError.
   */
  target: (endpoint: IAutoMovieVector3) => IAutoMovieVector3;

  /** Solve the proximal three bars and the declared terminal position/axis. */
  solve: (
    root: IAutoMovieVector3,
    endpoint: IAutoMovieVector3,
    fold: number,
  ) => IAutoMovieVector3[];
}
