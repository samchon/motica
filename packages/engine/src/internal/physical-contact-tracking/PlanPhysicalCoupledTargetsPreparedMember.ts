import type { IAutoMoviePhysicalProfile } from "@automovie/interface";

import type { IPlanPhysicalCoupledTargetsPreparedBody } from "./IPlanPhysicalCoupledTargetsPreparedBody";
import type { PlanPhysicalCoupledTargetsPlan } from "./PlanPhysicalCoupledTargetsPlan";

export interface PlanPhysicalCoupledTargetsPreparedMember {
  readonly seed: IPlanPhysicalCoupledTargetsPreparedBody["seed"];
  readonly body: string;
  readonly profile: IAutoMoviePhysicalProfile;
  readonly plan: PlanPhysicalCoupledTargetsPlan;
  readonly bones: readonly string[];
  readonly rowsOf: IPlanPhysicalCoupledTargetsPreparedBody["rowsOf"];
}
