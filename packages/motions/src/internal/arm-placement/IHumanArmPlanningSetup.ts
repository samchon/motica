import type { IAutoMovieMotionHumanArmGeometry } from "@automovie/interface";

import type { IHumanArmChart } from "./IHumanArmChart";

/** The shoulder chart belongs to the arm setup that first requests it. */
export interface IHumanArmPlanningSetup extends IAutoMovieMotionHumanArmGeometry.ISetup {
  planningChart?(): IHumanArmChart;
}
