import type { IAutoMovieInspectionLegendEntry } from "@automovie/interface";

import { COLOR } from "./COLOR";
import type { ILegendOfWitness } from "./ILegendOfWitness";
import { POSSIBLE_COLOR } from "./POSSIBLE_COLOR";

/**
 * Legend entries for the error and warning cubes drawn.
 */
export function legendOf(
  witnesses: readonly ILegendOfWitness[],
): IAutoMovieInspectionLegendEntry[] {
  const confirmed: number = witnesses.filter(
    ({ color }: { color: number }): boolean => color === COLOR,
  ).length;
  const warnings: number = witnesses.filter(
    (witness: ILegendOfWitness): boolean => witness.warning === true,
  ).length;
  const possible: number = witnesses.length - confirmed - warnings;
  const legend: IAutoMovieInspectionLegendEntry[] = [];
  if (confirmed !== 0)
    legend.push({ label: "production error", color: COLOR, count: confirmed });
  if (possible !== 0)
    legend.push({
      label: "possible production error",
      color: POSSIBLE_COLOR,
      count: possible,
    });
  if (warnings !== 0)
    legend.push({ label: "production warning", color: POSSIBLE_COLOR, count: warnings });
  return legend;
}
