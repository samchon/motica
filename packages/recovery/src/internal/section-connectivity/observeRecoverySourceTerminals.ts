import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieMeshCriticalVertex,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryCriticalBracketsPreparation,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoverySlabConnectivityGroup,
  IAutoMovieRecoverySourceTerminal,
  IAutoMovieRecoverySourceTerminalsObservation,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  findRecoveryCriticalVertices,
} from "../mesh-measurement/findRecoveryCriticalVertices";
import { prepareRecoveryCriticalBrackets } from "./prepareRecoveryCriticalBrackets";
import { prepareRecoverySlabGraph } from "./prepareRecoverySlabGraph";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Observe distal extrema and critical brackets from the original faces
 * supporting a supplied closed loop.
 */
export function observeRecoverySourceTerminals(
  input: IAutoMovieRecoverySourceTerminalsObservation.IInput,
): IAutoMovieResult<IAutoMovieRecoverySourceTerminal[], IAutoMovieRecoveryError.IInterruption | IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoverySourceTerminal[] | null> {
  if (!input.seeds.length) return { success: true, value: [] };
  const { prepared, heights }: typeof input = input;
  const uniqueHeights: number[] = [...new Set(heights)].sort(
    (a: number, b: number): number => a - b,
  );
  const low: number = uniqueHeights[0]!,
    high: number = uniqueHeights[uniqueHeights.length - 1]!;
  if (high <= low)
    return refuseRecoveryAdmission("$input.heights", { low, high },
      "Positive source extent along the terminal observation axis.",
      "Terminal observation needs a source projection range", "Use an axis with distinct source heights.");
  // The largest finite value has no finite successor to bound the half-space.
  if (high === Number.MAX_VALUE)
    return refuseRecoveryAdmission("$input.heights", high, "A source maximum with a larger representable bound.",
      "Source maximum has no larger half-space bound", "Work in the registered millimetre frame within the available range.");
  const upper: number = AutoMovieEngineMath.adjacentFloat64(high, true);
  const events: IAutoMovieMeshCriticalVertex[] = findRecoveryCriticalVertices(
    prepared.mesh,
    input.axis,
    heights,
  );
  const graph: ReturnType<typeof prepareRecoverySlabGraph> =
    prepareRecoverySlabGraph({
      triangles: prepared.mesh.triangles,
      canon: prepared.canon,
      heights,
    });
  if (!graph.success) return graph;
  const results: IAutoMovieRecoverySourceTerminal[] = [];
  for (const seed of input.seeds) {
    const polled: AutoMovieRecoveryBudgetCallback.ICheckpointStatus = input.checkpoint?.();
    if (polled?.success === false) return { ...polled, value: results.length === 0 ? null : results };
    const record: IAutoMovieRecoverySourceTerminal = {
      seed: {
        coordinateMm: seed.coordinateMm,
        loopIndex: seed.loopIndex,
        curveName: seed.curveName,
      },
      singleTipQualified: false,
      maximum: null,
      events: [],
      coordinatesMm: [],
      diagnostics: [],
    };
    results.push(record);
    if (seed.coordinateMm >= high) {
      record.diagnostics.push(
        "Seed has no source projection strictly beyond its plane",
      );
      continue;
    }
    const vertices: number[] = [];
    const probes: ReadonlySet<number>[] = [];
    for (const [vertex, faces] of prepared.vertexFaces)
      if (heights[vertex]! > seed.coordinateMm) {
        vertices.push(vertex);
        probes.push(faces);
      }
    const observed: ReturnType<(typeof graph)["value"]> = graph.value({
      beforeMm: seed.coordinateMm,
      afterMm: upper,
      before: [seed.faces],
      after: [],
      defects: [],
      probes,
    });
    if (!observed.success) return { ...observed, value: results.length > 1 ? results.slice(0, -1) : null };
    const incident: IAutoMovieRecoverySlabConnectivityGroup[] = observed.value.filter(
      (group: IAutoMovieRecoverySlabConnectivityGroup): boolean =>
        group.before.includes(0),
    );
    if (incident.length !== 1 || !incident[0]!.supported) {
      record.diagnostics.push(
        "Seed has no unique supported clipped distal source component",
        ...incident.flatMap(
          (group: IAutoMovieRecoverySlabConnectivityGroup): string[] =>
            group.reason ? [group.reason] : [],
        ),
      );
      continue;
    }
    const component: Set<number> = new Set(
      (incident[0]!.probes ?? []).map((i: number): number => vertices[i]!),
    );
    if (!component.size) {
      record.diagnostics.push(
        "Seeded distal component has no strictly distal source vertices",
      );
      continue;
    }
    let maximum: number = -Infinity;
    for (const vertex of component)
      maximum = Math.max(maximum, heights[vertex]!);
    const maxima: number[] = [...component].filter(
      (vertex: number): boolean => heights[vertex] === maximum,
    );
    record.maximum = {
      coordinateMm: maximum,
      pointsMm: maxima.map((vertex: number): [number, number, number] => [
        ...prepared.mesh.vertices[vertex]!,
      ]),
    };
    let boundaryEdges: number = 0;
    for (const [key, faces] of prepared.faceEdges) {
      const ends: number[] = key.split(",").map(Number);
      if (
        ends.some(
          (vertex: number): boolean =>
            component.has(vertex) && heights[vertex]! > seed.coordinateMm,
        ) &&
        faces.size !== 2
      )
        boundaryEdges++;
    }
    if (boundaryEdges)
      record.diagnostics.push(
        `Distal source component has ${boundaryEdges} boundary or nonmanifold original edges`,
      );
    const selected: IAutoMovieMeshCriticalVertex[] = events.filter(
      (event: IAutoMovieMeshCriticalVertex[][number]): boolean =>
        component.has(event.vertex),
    );
    const levels: Set<number> = new Set();
    const gaps: IAutoMovieRecoveryMeshSections["topologyGaps"] = [];
    const bracketed: IAutoMovieRecoveryCriticalBracketsPreparation.IResult =
      prepareRecoveryCriticalBrackets(
        selected,
        uniqueHeights,
        high - low,
        levels,
        record.diagnostics,
        gaps,
      );
    for (let i: number = 0; i < selected.length; i++) {
      const event: (typeof selected)[number] = selected[i]!;
      const bracket: (typeof bracketed.bracketed)[number] | undefined =
        bracketed.bracketed.find(
          (candidate: (typeof bracketed.bracketed)[number]): boolean =>
            candidate.event === event,
        );
      const regular: boolean =
        !bracketed.unsupportedVertices.has(event.vertex) &&
        event.manifold &&
        !event.flat &&
        ((event.lower === 0 && event.upper === 1) ||
          (event.lower === 1 && event.upper === 0) ||
          (event.lower === 2 && event.upper === 2));
      record.events.push({
        name: `source-critical.${i}`,
        coordinateMm: event.level,
        pointMm: [...event.p],
        lowerComponents: event.lower,
        upperComponents: event.upper,
        manifold: event.manifold,
        flat: event.flat,
        regular,
        beforeMm: bracket?.before ?? null,
        afterMm: bracket?.after ?? null,
      });
      levels.add(event.level);
    }
    record.coordinatesMm = [...levels]
      .filter((coordinate: number): boolean => coordinate > seed.coordinateMm)
      .sort((a: number, b: number): number => a - b);
    const terminal:
      | IAutoMovieRecoverySourceTerminal["events"][number]
      | undefined = record.events.find(
      (event: IAutoMovieRecoverySourceTerminal["events"][number]): boolean =>
        event.coordinateMm === maximum &&
        event.lowerComponents === 1 &&
        event.upperComponents === 0 &&
        event.regular,
    );
    record.singleTipQualified =
      boundaryEdges === 0 &&
      maxima.length === 1 &&
      record.events.length === 1 &&
      terminal !== undefined;
    if (!record.singleTipQualified)
      record.diagnostics.push(
        "A single point cap is not qualified: preserve the observed extrema, branches, plateaus and unresolved source links",
      );
  }
  return { success: true, value: results };
}
