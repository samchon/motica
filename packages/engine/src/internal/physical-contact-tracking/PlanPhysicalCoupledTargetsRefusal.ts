import type { IAutoMoviePhysicalCoupledTargetFit } from "@automovie/interface";

export type PlanPhysicalCoupledTargetsRefusal = Omit<
  IAutoMoviePhysicalCoupledTargetFit.IRefused,
  keyof IAutoMoviePhysicalCoupledTargetFit.IInterval
>;
