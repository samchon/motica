import type { AutoMovieGripKind, IAutoMovieRigidTransform } from "@automovie/interface";

/** Bound shoe-local removal grip frame and grip kind on one heel side. */
export interface IPreparedHeelGrip {
  readonly localFrame: IAutoMovieRigidTransform;
  readonly grip: AutoMovieGripKind;
}
