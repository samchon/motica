import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidState,
} from "@automovie/interface";

import { fluidDomainStep } from "./fluidDomainStep";
import { simulateFluidDomain } from "./simulateFluidDomain";

/**
 * Replay a fluid domain to the step `floor(max(time, 0) / dt + 1e-9)` of its
 * fixed clock.
 */
export function sampleFluidDomain(
  domain: IAutoMovieFluidDomain,
  time: number,
): IAutoMovieFluidState {
  return simulateFluidDomain(domain, fluidDomainStep(domain, time));
}
