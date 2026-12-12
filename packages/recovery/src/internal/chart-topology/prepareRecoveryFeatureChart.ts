import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryDiskChart,
  IAutoMovieRecoveryFeatureChartCuts,
  IAutoMovieRecoveryFeatureChartPreparation,
  IAutoMovieRecoveryMultiBoundaryChart,
} from "@automovie/interface";

import { analyzeRecoveryMultiBoundaryChart } from "./analyzeRecoveryMultiBoundaryChart";
import { createRecoveryFeatureChartCuts } from "./createRecoveryFeatureChartCuts";
import { prepareRecoveryDiskChart } from "./prepareRecoveryDiskChart";

/**
 * Prepare private four-sided charts from the declared feature-cut source.
 *
 * The charts are privately cut feature banks for one shared four-arc boundary
 * network, and every one stays an observation chart. Unique occurrence keys
 * guide the auxiliary cuts; repeated physical keys keep their source identity
 * without welding private fans. Original face and physical key ancestry stay in
 * millimetres.
 *
 * @param input The feature-cut source, its name and the remaining chart budget.
 * @returns The prepared charts, with closed or unqualified components, failed
 *   topology or disk admissions and an exhausted chart budget as explicit
 *   unsupported records.
 * @throws When the remaining chart budget is negative.
 */
export function prepareRecoveryFeatureChart(
  input: IAutoMovieRecoveryFeatureChartPreparation.IInput,
): IAutoMovieRecoveryFeatureChartPreparation.IResult {
  if (input.maxCharts < 0)
    throw new Error(
      "Feature preparation needs an explicit remaining chart budget",
    );
  const cut: IAutoMovieRecoveryFeatureChartCuts.IResult = createRecoveryFeatureChartCuts(
    input,
  ),
    charts: IAutoMovieRecoveryFeatureChartPreparation.IResult["charts"] = [],
    unsupported: IAutoMovieRecoveryFeatureChartPreparation.IResult["unsupported"] =
      [];
  for (let i: number = 0; i < cut.charts.length; i++) {
    const chart: IAutoMovieRecoveryFeatureChartCuts.IResult["charts"][number] =
        cut.charts[i]!,
      name: string = `${input.name}.feature.${i}`;
    try {
      if (charts.length >= input.maxCharts)
        throw new Error("feature-chart-work-prefix-exhausted");
      if (!chart.cycles.length)
        throw new Error(
          "Closed feature component requires a separate observation cut strategy",
        );
      let verticesMm: Readonly<AutoMovieVector3Tuple>[] = chart.verticesMm,
        triangles: [number, number, number][] = chart.triangles,
        physicalKeys: string[] = chart.physicalKeys,
        cycle: number[] = chart.cycles[0]!;
      if (chart.cycles.length > 1) {
        const physical: Map<string, string> = new Map(
          chart.occurrenceKeys.map(
            (key: string, id: number): [string, string] => [
              key,
              chart.physicalKeys[id]!,
            ],
          ),
        );
        const disk: IAutoMovieRecoveryMultiBoundaryChart.IResult = analyzeRecoveryMultiBoundaryChart(
          {
            verticesMm,
            triangles,
            vertexKeys: chart.occurrenceKeys,
            cycles: chart.cycles,
          },
        );
        verticesMm = disk.verticesMm;
        triangles = disk.triangles;
        physicalKeys = disk.vertexKeys.map(
          (key: string): string => physical.get(key)!,
        );
        cycle = disk.boundaryCycle;
        if (physicalKeys.some((key: string): boolean => !key))
          throw new Error("An auxiliary cut lost original physical identity");
      }
      const disk: IAutoMovieRecoveryDiskChart.IResult = prepareRecoveryDiskChart(
        {
          verticesMm,
          triangles,
          vertexKeys: physicalKeys,
          boundaryCycle: cycle,
          cornerDegrees: input.cornerDegrees,
        },
      );
      charts.push({
        name,
        verticesMm: disk.verticesMm,
        triangles: disk.triangles,
        physicalKeys: disk.vertexKeys,
        sides: disk.sides,
        insertions: disk.insertedBoundaryVertices,
        sourceFaces: [...new Set(chart.triangleSourceFaces)],
      });
    } catch (failure: unknown) {
      unsupported.push({
        chart: name,
        sourceFaces: [...new Set(chart.triangleSourceFaces)],
        reason: failure instanceof Error ? failure.message : String(failure),
      });
    }
  }
  return {
    charts,
    unsupported,
    featureArcs: cut.seams.length,
    observationDisplacementUpperMm: cut.observationDisplacementUpperMm,
    diagnostics: [
      ...cut.diagnostics,
      "Feature arc count refers to the validated pre-quarter cut charts; original bank ordinal paths are not final boundary-network witnesses.",
    ],
  };
}
