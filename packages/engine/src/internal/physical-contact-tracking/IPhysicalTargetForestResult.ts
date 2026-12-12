import type { IAutoMovieSolvePhysicalArticulationTargets } from "@automovie/interface";

/**
 * The best finite candidate and its number of attempted bounded updates.
 */
export interface IPhysicalTargetForestResult
  extends IAutoMovieSolvePhysicalArticulationTargets.IResult {
  readonly iterations: number;
}
