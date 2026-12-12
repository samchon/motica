import type { IAutoMovieFluidDomain } from "@automovie/interface";

/**
 * The step `floor(max(time, 0) / dt + 1e-9)` of a fluid domain's fixed clock
 * at a shot second.
 */
export function fluidDomainStep(
  domain: IAutoMovieFluidDomain,
  time: number,
): number {
  // The fixed clock has no ticks before its origin.
  const elapsed: number = time - Math.min(time, 0);
  return Math.floor(elapsed / domain.solver.fixedStepDuration + 1e-9);
}
