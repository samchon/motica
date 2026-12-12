import type {
  IAutoMovieRecoveryChartSurface,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { fitRecoveryChartSurface } from "../internal/chart-fitting/fitRecoveryChartSurface";

/**
 * Fits four-sided disk observations to bicubic charts.
 *
 * Sides follow bottom, right, top and left with increasing axis parameters.
 * Fitted parameters register the boundary observations. Sharing coefficients
 * qualifies C0 continuity. Transverse derivatives, injectivity, creases and
 * continuous source distance remain unqualified.
 *
 * When rank is unavailable, supported physical-area rows can qualify a
 * converged residual refit. Only a lower area RMS replaces an area fit.
 * Optional PL gradients constrain observed slopes without certifying G1 or
 * embedding.
 */
export namespace AutoMovieRecoveryChartSurface {
  /**
   * Fit one observed orientable disk with four ordered boundary paths in
   * millimetres. Paths include shared endpoint indices, in bottom, right, top
   * and left order with increasing chart parameters. Supply a complete shared
   * boundary authority or let the owner fit each path. Report numerical fit and
   * map qualifications independently.
   */
  export function fit(
    input: IAutoMovieRecoveryChartSurface.IFitInput,
  ): IAutoMovieResult<IAutoMovieRecoveryChartSurface.IFitResult, IAutoMovieRecoveryError, IAutoMovieRecoveryChartSurface.IFitResult | null> {
    return fitRecoveryChartSurface(input);
  }
}
