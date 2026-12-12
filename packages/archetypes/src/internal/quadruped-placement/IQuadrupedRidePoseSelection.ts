import type { IAutoMovieTransform } from "@automovie/interface";

import type { IQuadrupedForeSolution } from "../quadruped-anatomy/IQuadrupedForeSolution";
import type { IQuadrupedForeRootFit } from "./IQuadrupedForeRootFit";
import type { IQuadrupedRidePoseTypesSettled } from "./IQuadrupedRidePoseTypesSettled";
import type { QuadrupedPosePlanGoals } from "./QuadrupedPosePlanGoals";
import type { QuadrupedRidePoseTypesTarget } from "./QuadrupedRidePoseTypesTarget";

/** One sample's axial goals and their common admitted support height. */
export interface IQuadrupedRidePoseSelection {
  settled: IQuadrupedRidePoseTypesSettled;
  root: IQuadrupedForeRootFit<ReadonlyMap<QuadrupedRidePoseTypesTarget, IQuadrupedForeSolution>>;
  frame: IAutoMovieTransform;
  axial: QuadrupedPosePlanGoals;
  pelvis: number;
}
