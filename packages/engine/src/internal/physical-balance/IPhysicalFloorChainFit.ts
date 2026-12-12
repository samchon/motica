import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
  IAutoMovieSolvePhysicalArticulationTargets,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalFloorChainTarget } from "../../physics/AutoMovieEnginePhysicalFloorChainTarget";

export interface IPhysicalFloorChainFit {
  solve(
    moment: AutoMovieEnginePhysicalFloorChainTarget.MomentInput,
  ): IAutoMovieResult<
    IAutoMovieSolvePhysicalArticulationTargets.IResult,
    IAutoMoviePhysicalSimulationError,
    IAutoMovieSolvePhysicalArticulationTargets.IResult | null
  >;
  residual(
    moment: AutoMovieEnginePhysicalFloorChainTarget.MomentInput,
    clearance?: number,
  ): IAutoMovieResult<number, IAutoMoviePhysicalSimulationError, null>;
}
