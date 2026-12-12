import type { IAutoMoviePhysicalCoupledTargetFit, IAutoMoviePoses } from "@automovie/interface";

export interface PlanPhysicalCoupledTargetsConverged extends Omit<
  IAutoMoviePhysicalCoupledTargetFit.IConverged,
  keyof IAutoMoviePhysicalCoupledTargetFit.IInterval
> {
  readonly targets: Readonly<Record<string, IAutoMoviePoses>>;
}
