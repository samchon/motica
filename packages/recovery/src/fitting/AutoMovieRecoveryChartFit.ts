import type {
  IAutoMovieRecoveryChartFit,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { fitRecoveryChart } from "../internal/chart-fitting/fitRecoveryChart";

/**
 * Joint Bernstein fitting with fixed shared coefficients and explicit box
 * constraints.
 */
export namespace AutoMovieRecoveryChartFit {
  /**
   * Fits a registered bicubic chart to weighted position and gradient
   * observations.
   *
   * Controls use millimetres. Supply an ordered enclosure, valid UV and patch
   * addresses, and positive tolerances with a safe iteration cap. A refused
   * fit retains residual, rank and projected-gradient diagnostics when a
   * usable candidate exists.
   */
  export function fit(
    input: IAutoMovieRecoveryChartFit.IInput,
  ): IAutoMovieResult<IAutoMovieRecoveryChartFit.IResult, IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryChartFit.IResult | null> {
    return fitRecoveryChart(input);
  }
}
