import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import { admitNormalizedPhases64 } from "./admitNormalizedPhases64";

/**
 * Admit a positive normalized piecewise phase chart.
 *
 * Cumulative boundaries must increase representably; only the final endpoint
 * absorbs summation roundoff. Coefficients are unchanged.
 */
export function compileNormalizedPhases64(
  widths: readonly number[],
  count: number,
): number[] {
  const result = admitNormalizedPhases64(widths, count, "$input.widths");
  if (!result.success) throw new Error(readGeometryFailureReason(result));
  return result.value;
}
