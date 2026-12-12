import type { IAutoMovieErrorFeasible } from "@automovie/interface";

/** Render the feasible range or authored alternatives in a structured refusal. */
export function describeArchetypeFeasibility(feasible: IAutoMovieErrorFeasible): string {
  if (feasible.kind === "alternatives")
    return feasible.values.length === 0 ? "none" : feasible.values.join(", ");
  const { minimum, maximum, open, unit } = feasible;
  const lower: boolean = open === "minimum" || open === "both";
  const upper: boolean = open === "maximum" || open === "both";
  const suffix: string = unit === "" ? "" : ` ${unit}`;
  const bound: string =
    minimum !== null && maximum !== null
      ? lower || upper
        ? `${lower ? "(" : "["}${minimum}, ${maximum}${upper ? ")" : "]"}`
        : `${minimum} to ${maximum}`
      : minimum !== null
        ? `${lower ? "greater than" : "at least"} ${minimum}`
        : maximum !== null
          ? `${upper ? "less than" : "at most"} ${maximum}`
          : "any";
  return `${bound}${suffix}${feasible.whole === true ? " in whole steps" : ""}`;
}
