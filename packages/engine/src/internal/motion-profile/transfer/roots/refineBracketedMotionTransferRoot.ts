import { AutoMovieEngineMath } from "../../../../math/AutoMovieEngineMath";
import { MOTION_TRANSFER_ROOT_TOLERANCE } from "./MOTION_TRANSFER_ROOT_TOLERANCE";
import { evaluateMotionTransferPolynomial } from "./evaluateMotionTransferPolynomial";

/** Refine an already bracketed isolated real root. */
export function refineBracketedMotionTransferRoot(
  coefficients: readonly number[],
  low: number,
  high: number,
): number {
  const tolerance = Math.max(
    MOTION_TRANSFER_ROOT_TOLERANCE,
    Number.EPSILON * Math.max(Math.abs(low), Math.abs(high)),
  );
  const result = AutoMovieEngineMath.bracketedRootSearch(
    (x) => evaluateMotionTransferPolynomial(coefficients, x),
    low,
    high,
    tolerance,
    128,
  );
  return typeof result.value === "number" ? result.value : NaN;
}
