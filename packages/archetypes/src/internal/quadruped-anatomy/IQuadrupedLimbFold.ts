import type { IAutoMovieVector3 } from "@automovie/interface";

/** An oriented foot's limb fit once its carpus or hock fold is known. */
export interface IQuadrupedLimbFold {
  /** Length from the elbow or stifle to the constrained ankle target. */
  lowerLength: number;

  /** Solve from the selected root to the unchanged terminal endpoint. */
  solve: (root: IAutoMovieVector3, endpoint: IAutoMovieVector3) => IAutoMovieVector3[];
}
