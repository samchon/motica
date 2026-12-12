import type { IWorkingSeatRidePlanWritten } from "./IWorkingSeatRidePlanWritten";

/**
 * The sample held from a fixed second to the ride's end.
 */
export interface IWorkingSeatRideFixed {
  readonly start: number;
  readonly sample: IWorkingSeatRidePlanWritten;
}
