import type { IHumanArmTrajectoryTimed } from "./IHumanArmTrajectoryTimed";
import type { IHumanArmTrajectoryUntimed } from "./IHumanArmTrajectoryUntimed";

/**
 * A trajectory's timing.
 */
export type IHumanArmTrajectoryTiming =
  | IHumanArmTrajectoryTimed
  | IHumanArmTrajectoryUntimed;
