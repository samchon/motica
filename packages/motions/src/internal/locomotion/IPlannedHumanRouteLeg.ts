import type { IHumanPlan } from "../action-preparation/IHumanPlan";

/** A route leg with its playable walk and whether it reached its destination. */
export interface IPlannedHumanRouteLeg {
  plan: IHumanPlan;
  complete: boolean;
}
