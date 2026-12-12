import type { IAutoMovieAnalysisTarget, IAutoMovieConstraintError } from "@automovie/interface";

/** Locate malformed authored target fields in declaration order. */
export function collectAnalysisTargetFindings(
  targets: readonly IAutoMovieAnalysisTarget[],
  path: string,
): IAutoMovieConstraintError[] {
  const errors: IAutoMovieConstraintError[] = [];
  const seen: Set<string> = new Set();
  function record(
    index: number,
    field: "key" | "unit",
    value: string,
    expected: string,
    reason: string,
    fix: string,
  ): void {
    errors.push({
      domain: "constraint", kind: "type", severity: "error",
      path: `${path}[${index}].${field}`, value, expected, reason, fix,
    });
  }
  for (const [index, target] of targets.entries()) {
    if (target.key.trim().length === 0)
      record(index, "key", target.key, "A nonblank metric key",
        "an analysis target must name a non-blank metric key",
        "Name a metric reported by this analysis.");
    if (target.unit.trim().length === 0)
      record(index, "unit", target.unit, "A nonblank measurement unit",
        `analysis target "${target.key}" must state the unit its value is in`,
        "State the unit in which the target threshold is measured.");
    if (seen.has(target.key))
      record(index, "key", target.key, "A unique metric key",
        `analysis target "${target.key}" is declared more than once`,
        "Keep one target per metric key.");
    seen.add(target.key);
  }
  return errors;
}
