import type { IAutoMovieRecoveryRegularizationUpdate } from "@automovie/interface";

/**
 * Update damping from one selected step's actual-to-predicted decrease.
 *
 * The multiplier is the reciprocal of Ceres's accepted-step radius rule,
 * `max(1/3, 1 - (2 * ratio - 1)^3)`, unclamped
 * (levenberg_marquardt_strategy.cc, blob
 * 9e25466e61e0cc6a2c1136131c48c841bd365fcc, lines 162-168). Radius caps,
 * diagonal clamps and rejected-step rules are absent, so the rule alone
 * carries no Levenberg-Marquardt or constrained convergence theorem.
 *
 * @param damping The previous damping.
 * @param actualDecrease The step's computed objective decrease.
 * @param predictedDecrease The undamped model's predicted decrease, or `null`
 *   when none was computed.
 * @returns The new damping with its ratio and factor, or the previous damping
 *   with the reason no update is supported.
 * @throws When the previous damping is not positive.
 * @see https://ceres-solver.googlesource.com/ceres-solver/+/master/internal/ceres/levenberg_marquardt_strategy.cc
 */
export function updateRecoveryRegularization(
  damping: number,
  actualDecrease: number,
  predictedDecrease: number | null,
): IAutoMovieRecoveryRegularizationUpdate {
  if (damping <= 0)
    throw new Error(
      "camera-regularization: positive previous damping required",
    );
  const result: IAutoMovieRecoveryRegularizationUpdate = {
    supported: false,
    reason: "decrease-unsupported",
    previousDamping: damping,
    damping,
    actualDecrease: bounded(actualDecrease) ? actualDecrease : null,
    predictedDecrease:
      predictedDecrease !== null && bounded(predictedDecrease)
        ? predictedDecrease
        : null,
    ratio: null,
    factor: null,
  };
  if (
    result.actualDecrease === null ||
    result.actualDecrease <= 0 ||
    result.predictedDecrease === null ||
    result.predictedDecrease <= 0
  )
    return result;
  const ratio: number = result.actualDecrease / result.predictedDecrease;
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (ratio <= 0 || ratio === Infinity) {
    result.reason = "ratio-unsupported";
    return result;
  }
  result.ratio = ratio;
  const factor: number =
    ratio >= 1 ? 1 / 3 : Math.max(1 / 3, 1 - (2 * ratio - 1) ** 3);
  result.factor = factor;
  const next: number = damping * factor;
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (next <= 0 || next === Infinity) {
    result.reason = "damping-unsupported";
    return result;
  }
  result.supported = true;
  result.reason = "accepted-agreement";
  result.damping = next;
  return result;
}

/** Whether a decrease is a number rather than an overflow. */
// Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
function bounded(value: number): boolean {
  return Math.abs(value) !== Infinity;
}
