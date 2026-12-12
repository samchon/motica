import type { IHumanPathParameterizationTimed } from "../../path-timing/IHumanPathParameterizationTimed";

export interface IHumanArmTrajectoryTimed {
  success: true;
  timed: IHumanPathParameterizationTimed;
  /** The geometric path coordinate of every station, from zero to one. */
  parameter: readonly number[];
}
