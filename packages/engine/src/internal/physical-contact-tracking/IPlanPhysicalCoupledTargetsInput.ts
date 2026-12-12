import type {
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePreparePhysicalGeometry,
} from "@automovie/interface";

import type { PlanPhysicalCoupledTargetsMember } from "./PlanPhysicalCoupledTargetsMember";
import type { PlanPhysicalCoupledTargetsPlan } from "./PlanPhysicalCoupledTargetsPlan";

export interface IPlanPhysicalCoupledTargetsInput {
  /**
   * Admitted body profiles and relationship budgets.
   */
  readonly scene: IAutoMoviePhysicalSimulationInput.IInput;
  /**
   * One mutually dependent group, in any order.
   */
  readonly members: readonly PlanPhysicalCoupledTargetsMember[];
  /**
   * World transforms from a single simultaneous snapshot.
   */
  readonly actual: PlanPhysicalCoupledTargetsPlan["actual"];
  readonly geometry: IAutoMoviePreparePhysicalGeometry.IQueries;
  /**
   * Existing world floor lower bound, metres.
   */
  readonly floor: number;
}
