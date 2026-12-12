import type { PlanPhysicalCoupledTargetsPlan } from "./PlanPhysicalCoupledTargetsPlan";
import type { PlanPhysicalCoupledTargetsTarget } from "./PlanPhysicalCoupledTargetsTarget";

export interface PlanPhysicalCoupledTargetsMember {
  readonly body: string;
  /**
   * The active admitted interval goal.
   */
  readonly target: PlanPhysicalCoupledTargetsTarget;
  /**
   * Actual support rows selected for that same interval.
   */
  readonly supports?: PlanPhysicalCoupledTargetsPlan["supports"];
}
