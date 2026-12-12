import type {
  IAutoMovieRecoveryChartFit,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { createRecoveryChartFitReport } from "./createRecoveryChartFitReport";
import { createRecoveryChartFitSystem } from "./createRecoveryChartFitSystem";
import { prepareRecoveryChartFit } from "./prepareRecoveryChartFit";
import { solveRecoveryChartFit } from "./solveRecoveryChartFit";

/**
 * Fits a registered bicubic chart to weighted position and gradient
 * observations.
 *
 * Controls use millimetres. Supply an ordered enclosure, valid chart addresses
 * and positive tolerances. Refused fits retain available residual, rank and
 * projected-gradient diagnostics.
 */
export function fitRecoveryChart(
  input: IAutoMovieRecoveryChartFit.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartFit.IResult, IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryChartFit.IResult | null> {
  const prepared: ReturnType<typeof prepareRecoveryChartFit> = prepareRecoveryChartFit(input);
  if (!prepared.success) return prepared;
  const system: ReturnType<typeof createRecoveryChartFitSystem> = createRecoveryChartFitSystem(input, prepared.value);
  if (!system.success) return system;
  const solution: ReturnType<typeof solveRecoveryChartFit> = solveRecoveryChartFit(input, prepared.value, system.value);
  if (!solution.success && solution.value === null) return { ...solution, value: null };
  const report: ReturnType<typeof createRecoveryChartFitReport> = createRecoveryChartFitReport(
    input,
    prepared.value,
    system.value,
    solution.value!,
  );
  if (!report.success)
    return solution.success
      ? report
      : { ...solution, value: null, errors: [...solution.errors, ...report.errors] };
  if (!solution.success) report.value.qualified = false;
  return { ...solution, value: report.value };
}
