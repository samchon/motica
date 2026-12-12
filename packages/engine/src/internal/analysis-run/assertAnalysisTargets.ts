import type { IAutoMovieAnalysisTarget, IAutoMovieConstraintError } from "@automovie/interface";

import { collectAnalysisTargetFindings } from "./collectAnalysisTargetFindings";

export function assertAnalysisTargets(
  targets: readonly IAutoMovieAnalysisTarget[],
): void {
  const first: IAutoMovieConstraintError | undefined =
    collectAnalysisTargetFindings(targets, "$input.targets")[0];
  if (first !== undefined) throw new Error(first.reason);
}
