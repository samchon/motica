import type {
  AutoMovieRecoveryOperator,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { recoveryFinding } from "./recoveryFinding";
import { interruptedRecovery } from "./interruptedRecovery";

/** Report usable recovery output and retain the coverage diagnostics. */
export function completeRecovery<T>(
  operator: AutoMovieRecoveryOperator,
  type: IAutoMovieRecoveryResult.Coverage,
  value: T,
  diagnostics: readonly string[],
  findings: readonly IAutoMovieRecoveryError[] = [],
): IAutoMovieRecoveryResult<T> {
  const warnings: IAutoMovieRecoveryError[] = diagnostics.map(
    (reason: string): IAutoMovieRecoveryError =>
      recoveryFinding(operator, "coverage", reason),
  );
  const errors: IAutoMovieRecoveryError[] = [];
  for (const finding of findings)
    if (finding.severity === "warning") warnings.push(finding);
    else errors.push(finding);
  if (errors.length > 0)
    return interruptedRecovery<T>(operator, {
      success: false,
      value,
      errors,
      ...(warnings.length === 0 ? {} : { warnings }),
    });
  return {
    success: true,
    type,
    operator,
    value,
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
