import type {
  IAutoMovieSolvePhysicalFloorChainTarget,
} from "@automovie/interface";

import type { IPhysicalFloorChainFit } from "../internal/physical-balance/IPhysicalFloorChainFit";
import { preparePhysicalFloorChainFit } from "../internal/physical-balance/preparePhysicalFloorChainFit";

/** Physical floor-chain target fitting. */
export namespace AutoMovieEnginePhysicalFloorChainTarget {
  /** Prepare a solve that fits endpoint and floor constraints together. */
  export function prepareSolve(
    input: FixedInput,
  ): IPhysicalFloorChainFit["solve"] {
    return preparePhysicalFloorChainFit(input).solve;
  }

  /** What every fit of one chain shares. */
  export type FixedInput = Omit<
    IAutoMovieSolvePhysicalFloorChainTarget.IInput,
    keyof MomentInput
  >;

  /** The seed, the goal, its height and the floor of one fit. */
  export type MomentInput = Pick<
    IAutoMovieSolvePhysicalFloorChainTarget.IInput,
    "targets" | "goal" | "endpointHeight" | "floor"
  >;
}
