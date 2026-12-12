import type { IHumanPathParameterizationResult } from "../../path-timing/IHumanPathParameterizationResult";

export interface IHumanArmTrajectoryUntimed {
  success: false;
  type: Exclude<IHumanPathParameterizationResult["status"], "ok"> | "untraversable";
}
