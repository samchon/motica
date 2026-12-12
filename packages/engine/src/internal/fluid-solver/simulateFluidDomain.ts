import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidState,
} from "@automovie/interface";

import { prepareFluidDomainReplay } from "./prepareFluidDomainReplay";

/**
 * Replay a caller-admitted fluid domain from its authored depths and still
 * faces to one absolute step of its fixed clock, on the Arakawa C grid with
 * upwind continuity, a per-donor positivity limiter and explicit ledgers.
 */
export function simulateFluidDomain(
  domain: IAutoMovieFluidDomain,
  step: number,
): IAutoMovieFluidState {
  return prepareFluidDomainReplay(domain)(step);
}
