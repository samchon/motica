/**
 * A trajectory's transports retimed apart (`transports`).
 */
export type IHumanArmTrajectoryTransports =
  | IHumanArmTrajectoryRetimedTransports
  | IHumanArmTrajectoryUntimedTransports;

import type { IHumanArmTrajectoryRetimedTransports } from "./IHumanArmTrajectoryRetimedTransports";
import type { IHumanArmTrajectoryUntimedTransports } from "./IHumanArmTrajectoryUntimedTransports";
