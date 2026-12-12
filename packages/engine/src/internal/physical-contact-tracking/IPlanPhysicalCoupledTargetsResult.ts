import type { IAutoMoviePhysicalCoupledTargetFit } from "@automovie/interface";

import type { PlanPhysicalCoupledTargetsConverged } from "./PlanPhysicalCoupledTargetsConverged";
import type { PlanPhysicalCoupledTargetsRefusal } from "./PlanPhysicalCoupledTargetsRefusal";

export type IPlanPhysicalCoupledTargetsResult =
  | PlanPhysicalCoupledTargetsConverged
  | Omit<IAutoMoviePhysicalCoupledTargetFit.IUnconverged, keyof IAutoMoviePhysicalCoupledTargetFit.IInterval>
  | PlanPhysicalCoupledTargetsRefusal;
