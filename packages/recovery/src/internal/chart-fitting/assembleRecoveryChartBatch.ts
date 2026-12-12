import type {
  IAutoMovieRecoveryChartBatch,
  IAutoMovieRecoveryChartBoundaryChordsRefinement,
  IAutoMovieRecoveryChartBoundaryNetwork,
  IAutoMovieRecoveryError,
} from "@automovie/interface";

import {
  reconcileRecoveryChartBoundaryNetwork,
} from "../chart-boundaries/reconcileRecoveryChartBoundaryNetwork";
import {
  refineRecoveryChartBoundaryChords,
} from "../chart-boundaries/refineRecoveryChartBoundaryChords";
import { fitRecoveryChartSurface } from "./fitRecoveryChartSurface";

/**
 * Fit a selected private chart batch after one common boundary-network pass.
 * All chart families enter the same network before any coefficient solve, so
 * observed quarter cuts and maximal physical arcs can be reconciled across
 * selected slabs. Chart names retain the caller's private ownership metadata. A
 * failed global network falls back to explicitly unqualified independent
 * networks, preserving finite siblings without claiming shared-bank continuity.
 * Failed maps and fits remain local results and never supply a source mesh.
 */
export function* assembleRecoveryChartBatch(
  input: IAutoMovieRecoveryChartBatch.IInput,
): Generator<IAutoMovieRecoveryChartBatch.IResult, void, void> {
  const reconciled: ReturnType<typeof reconcileRecoveryChartBoundaryNetwork> =
    reconcileRecoveryChartBoundaryNetwork({ charts: input.charts, owner: input.owner });
  const sharedBoundaryQualified: boolean = reconciled.success;
  const warnings: IAutoMovieRecoveryError[] = reconciled.success ? [] : reconciled.errors.map(
    (finding): IAutoMovieRecoveryError.IAdmission => ({ ...finding, severity: "warning" }),
  );
  const network: IAutoMovieRecoveryChartBoundaryNetwork.IResult = reconciled.success
    ? reconciled.value
    : {
      charts: [],
      maximumPointChangeMm: 0,
      diagnostics: [
        `Selected-domain common network failed; independent finite siblings remain without shared-bank qualification: ${reconciled.errors.map(({ reason }) => reason).join("; ")}`,
      ],
    };
  if (!reconciled.success)
    for (const [index, prepared] of input.charts.entries()) {
      const independent: ReturnType<typeof reconcileRecoveryChartBoundaryNetwork> = reconcileRecoveryChartBoundaryNetwork({
        charts: [prepared],
        owner: input.owner,
      });
      if (!independent.success) {
        yield {
          ...independent,
          value: {
            type: "boundary-network-refused",
            name: prepared.name,
            chart: null,
            fit: null,
            sharedBoundaryQualified: false,
            networkMaximumPointChangeMm: null,
            diagnostics: network.diagnostics,
          },
          errors: independent.errors.map((finding): IAutoMovieRecoveryError.IAdmission => ({
            ...finding,
            path: finding.path.replace(/^\$input\.charts\[0\]/, `$input.charts[${index}]`),
          })),
          ...(warnings.length === 0 ? {} : { warnings }),
        };
        continue;
      }
      network.charts.push(...independent.value.charts);
      network.maximumPointChangeMm = Math.max(
        network.maximumPointChangeMm,
        independent.value.maximumPointChangeMm,
      );
      network.diagnostics.push(...independent.value.diagnostics);
    }
  for (const chart of network.charts) {
    const refinement: ReturnType<typeof refineRecoveryChartBoundaryChords> =
      refineRecoveryChartBoundaryChords({
        verticesMm: chart.verticesMm,
        triangles: chart.triangles,
        vertexKeys: chart.physicalKeys,
        sides: chart.sides,
      });
    if (!refinement.success) {
      yield {
        ...refinement,
        ...(warnings.length === 0 ? {} : { warnings }),
        value: {
          type: "chart-fit-refused",
          name: chart.name,
          chart,
          fit: null,
          sharedBoundaryQualified,
          networkMaximumPointChangeMm: network.maximumPointChangeMm,
          diagnostics: network.diagnostics,
        },
      };
      continue;
    }
    const refined: IAutoMovieRecoveryChartBoundaryChordsRefinement.IResult = refinement.value;
    const fit: ReturnType<typeof fitRecoveryChartSurface> = fitRecoveryChartSurface(
      {
        ...input.fit,
        name: chart.name,
        verticesMm: refined.verticesMm,
        triangles: refined.triangles,
        sides: chart.sides,
        boundaries: chart.boundaries,
      },
    );
    yield {
      ...fit,
      ...(warnings.length === 0 ? {} : { warnings: [...warnings, ...(fit.warnings ?? [])] }),
      value: {
        type: fit.success ? "fitted" : "chart-fit-refused",
        name: chart.name,
        chart: {
          ...chart,
          verticesMm: refined.verticesMm,
          triangles: refined.triangles,
          physicalKeys: refined.vertexKeys,
        },
        fit: fit.value,
        sharedBoundaryQualified,
        networkMaximumPointChangeMm: network.maximumPointChangeMm,
        diagnostics: network.diagnostics,
      },
    };
  }
}
