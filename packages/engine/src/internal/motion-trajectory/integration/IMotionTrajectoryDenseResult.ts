import type { IAutoMovieTrajectoryIntegrationError } from "@automovie/interface";

import type { IMotionTrajectoryDenseStep } from "../sampling/IMotionTrajectoryDenseStep";

/** A dense extension and the physical defect that admits or rejects it. */
export interface IMotionTrajectoryDenseResult {
  /**
   * Numeric continuous extension with no callbacks.
   */
  step: IMotionTrajectoryDenseStep;
  /**
   * Largest checked normalized defect, or the first value that rejects.
   */
  error: number;
  /**
   * Owned first failing physical probe; absent on acceptance or numeric
   * rejection.
   */
  probe?: IAutoMovieTrajectoryIntegrationError.IProbe | undefined;
}
