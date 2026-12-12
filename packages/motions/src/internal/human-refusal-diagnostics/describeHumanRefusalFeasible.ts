import type { IAutoMovieErrorFeasible } from "@automovie/interface";

/** Show excluded ends and whole-number ranges in the feasible set. */
export function describeHumanRefusalFeasible(
  feasible: IAutoMovieErrorFeasible,
): string {
  if (feasible.kind === "alternatives")
    return feasible.values.length === 0 ? "none" : feasible.values.join(", ");
  const unit: string = feasible.unit === "" ? "" : ` ${feasible.unit}`;
  const whole: string = feasible.whole === true ? " (a whole number)" : "";
  const above: boolean =
    feasible.open === "minimum" || feasible.open === "both";
  const below: boolean =
    feasible.open === "maximum" || feasible.open === "both";
  if (feasible.minimum !== null && feasible.maximum !== null)
    return `${above ? "more than " : ""}${feasible.minimum} to ${below ? "less than " : ""}${feasible.maximum}${unit}${whole}`;
  if (feasible.minimum !== null)
    return `${above ? "more than" : "at least"} ${feasible.minimum}${unit}${whole}`;
  if (feasible.maximum !== null)
    return `${below ? "less than" : "at most"} ${feasible.maximum}${unit}${whole}`;
  return `any${unit}${whole}`;
}
