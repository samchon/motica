import type {
  AutoMovieVector3Tuple,
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieRecoveryAtlasObservation,
  IAutoMovieRecoveryAtlasObservationCreases,
  IAutoMovieRecoveryAtlasObservationInput,
  IAutoMovieRecoveryAtlasObservationSource,
  IAutoMovieRecoveryChartAssembly,
  IAutoMovieRecoveryChartBoundary,
  IAutoMovieRecoveryEventRegion,
  IAutoMovieRecoveryPendingChartObservation,
} from "@automovie/interface";

import {
  createRecoveryChartBoundary,
} from "../chart-boundaries/createRecoveryChartBoundary";
import {
  computeRecoveryAtlasObservationNormals,
} from "./computeRecoveryAtlasObservationNormals";
import { observeRecoveryAtlasChart } from "./observeRecoveryAtlasChart";
import { observeRecoveryAtlasCreases } from "./observeRecoveryAtlasCreases";
import { observeRecoveryAtlasFeatures } from "./observeRecoveryAtlasFeatures";
import {
  prepareRecoveryAtlasObservationSource,
} from "./prepareRecoveryAtlasObservationSource";
import { publishRecoveryAtlasObservation } from "./publishRecoveryAtlasObservation";

/**
 * Fit the selected registered source interval domain as private charts with
 * shared physical boundaries.
 */
export function observeRecoveryAtlas(
  input: IAutoMovieRecoveryAtlasObservationInput,
  observe?: ((record: object) => void) | undefined,
): IAutoMovieRecoveryAtlasObservation {
  const {
    order,
    selection,
    heights,
    region,
    index,
  }: IAutoMovieRecoveryAtlasObservationSource.IResult =
    prepareRecoveryAtlasObservationSource(input);
  const controls: IAutoMovieBicubicAtlasGeometry["controls"] = [],
    patches: IAutoMovieBicubicAtlasGeometry["patches"] = [],
    charts: object[] = [],
    privateLedger: object[] = [];
  const boundaryOwner: IAutoMovieRecoveryChartBoundary.IResult =
    createRecoveryChartBoundary({
      toleranceMm: input.toleranceMm,
      maxSpans: input.maxSpans,
      cornerDegrees: input.cornerDegrees,
    });
  const fittedCharts: IAutoMovieRecoveryChartAssembly.ICharts[number][] = [];
  const pending: IAutoMovieRecoveryPendingChartObservation[] = [],
    failedSelectedComponents: Set<string> = new Set();
  const inventory: IObserveRecoveryAtlasInventoryItem[] = [];
  const sourceNormals: number[][] = computeRecoveryAtlasObservationNormals(
    input,
  );
  let visitedIntervals: number = 0,
    visitedComponents: number = 0,
    unsupportedComponents: number = 0;
  const visitedIntervalIds: number[] = [];
  const representedFaces: Set<number> = new Set(),
    encounteredFaces: Set<number> = new Set();
  const planeOwners: Map<string, number> = new Map();
  const priorityFaces: Set<number> = new Set(input.priorityFaces ?? []);
  for (const face of priorityFaces)
    if (face < 0 || face >= input.triangles.length)
      throw new Error(
        "Private work priorities must address original source faces",
      );
  for (const interval of selection.intervals) {
    if (
      visitedIntervals >= input.maxIntervals ||
      pending.length >= input.maxCharts
    )
      break;
    const beforeMm: number = input.levelsMm[interval]!,
      afterMm: number = input.levelsMm[interval + 1]!;
    const candidates: number[] = [
      ...new Set([
        ...index.slab(beforeMm, afterMm),
        ...index.cut(beforeMm),
        ...index.cut(afterMm),
      ]),
    ].sort((a: number, b: number): number => a - b);
    const observed: IAutoMovieRecoveryEventRegion.IResult = region({
      beforeMm,
      afterMm,
      candidates,
      ports: [],
    });
    visitedIntervals++;
    visitedIntervalIds.push(interval);
    const byRaw: Map<string, string> = new Map(
      observed.nodes.map(
        (node: (typeof observed.nodes)[number]): [string, string] => [
          node.id,
          node.incidenceId,
        ],
      ),
    );
    const nodes: Map<string, (typeof observed.nodes)[number]> = new Map(),
      occurrences: Map<string, (typeof observed.occurrences)[number]> = new Map(
        observed.occurrences.map(
          (
            row: (typeof observed.occurrences)[number],
          ): [string, (typeof observed.occurrences)[number]] => [row.id, row],
        ),
      );
    for (const node of observed.nodes)
      if (!nodes.has(node.incidenceId)) nodes.set(node.incidenceId, node);
    for (const cell of observed.cells) encounteredFaces.add(cell.face);
    const outcomes: object[] = [];
    const componentOrder: (typeof observed.components)[number][] = [
      ...observed.components,
    ].sort(
      (
        a: (typeof observed.components)[number],
        b: (typeof observed.components)[number],
      ): number =>
        Number(
          b.faces.some((face: number): boolean => priorityFaces.has(face)),
        ) -
          Number(
            a.faces.some((face: number): boolean => priorityFaces.has(face)),
          ) || a.id - b.id,
    );
    for (const component of componentOrder) {
      visitedComponents++;
      const name: string = `chart.${interval}.${component.id}`;
      let reason: string | null = null;
      const reasons: string[] = [];
      let chartFindings: Extract<ReturnType<typeof observeRecoveryAtlasChart>, { success: false }>["errors"] | undefined;
      function mark(value: string): void {
        reasons.push(value);
        reason ??= value;
      }
      const supportedTopology: boolean =
        component.topology.manifold &&
        component.topology.orientable === true &&
        component.cycles.length > 0 &&
        component.topology.euler === 2 - component.cycles.length &&
        component.cycles.every(
          (cycle: (typeof component.cycles)[number]): boolean =>
            cycle.orientation === "coherent",
        );
      const cycleSides: string[] = component.cycles.map(
        (cycle: (typeof component.cycles)[number]): string => {
          const labels: Set<string> = new Set(
            cycle.occurrences.map(
              (row: (typeof cycle.occurrences)[number]): string =>
                occurrences.get(row.id)!.side,
            ),
          );
          return labels.size === 1 ? [...labels][0]! : "mixed";
        },
      );
      const annular: boolean =
        supportedTopology &&
        component.cycles.length === 2 &&
        cycleSides.includes("before") &&
        cycleSides.includes("after");
      let generalDisk: boolean =
        supportedTopology && !annular && component.cycles.length > 1;
      if (pending.length >= input.maxCharts)
        mark("chart-work-prefix-exhausted");
      else if (!supportedTopology)
        mark(
          "component-is-not-a-qualified-orientable-genus-zero-surface-with-boundary",
        );
      else if (
        component.cells.some(
          (id: number): boolean =>
            observed.cells[id]!.stratum.kind === "plane" ||
            observed.cells[id]!.sourceGeometryRank !== 2,
        )
      )
        mark(
          "plane-stratum-or-degenerate-source-cell-needs-separate-chart-owner",
        );
      const {
        creaseFaces,
        featureEdges,
      }: IAutoMovieRecoveryAtlasObservationCreases.IResult =
        observeRecoveryAtlasCreases({
          input,
          observed,
          component,
          sourceNormals,
          byRaw,
          mark,
          reason,
        });
      const cycle: (typeof component.cycles)[number] | undefined =
        component.cycles[0];
      type Run = { side: "before" | "after" | "physical"; nodes: string[] };
      const runs: Run[] = [];
      if (!reason && cycle && !annular && component.cycles.length === 1) {
        const sides: ("before" | "after" | "physical")[] =
          cycle.occurrences.map(
            (
              item: (typeof cycle.occurrences)[number],
            ): "before" | "after" | "physical" =>
              occurrences.get(item.id)!.side,
          );
        const start: number = sides.findIndex(
          (side: string, i: number): boolean =>
            side !== sides[(i + sides.length - 1) % sides.length],
        );
        if (start < 0) generalDisk = true;
        else
          for (let k: number = 0; k < sides.length; k++) {
            const i: number = (start + k) % sides.length,
              side: Run["side"] = sides[i]!,
              a: string = cycle.nodes[i]!,
              b: string = cycle.nodes[(i + 1) % sides.length]!;
            if (!runs.length || runs.at(-1)!.side !== side)
              runs.push({ side, nodes: [a, b] });
            else runs.at(-1)!.nodes.push(b);
            if (
              side === "physical" &&
              !occurrences.get(cycle.occurrences[i]!.id)!.physicalBoundary
            )
              mark("boundary-path-lacks-physical-source-incidence");
          }
        if (
          runs.length !== 4 ||
          runs.filter((run: Run): boolean => run.side === "before").length !==
            1 ||
          runs.filter((run: Run): boolean => run.side === "after").length !==
            1 ||
          runs.filter((run: Run): boolean => run.side === "physical").length !==
            2
        )
          generalDisk = true;
      }
      if (!reason)
        try {
          const start: number = runs.findIndex(
            (run: Run): boolean => run.side === "before",
          ),
            ordered: Run[] =
              annular || generalDisk
                ? []
                : Array.from(
                    { length: 4 },
                    (_: unknown, i: number): Run => runs[(start + i) % 4]!,
                  );
          if (!annular && !generalDisk && ordered[2]!.side !== "after")
            generalDisk = true;
          const vertexIds: string[] = [
            ...new Set(
              component.cells.flatMap((id: number): string[] =>
                observed.cells[id]!.nodes.map(
                  (raw: string): string => byRaw.get(raw)!,
                ),
              ),
            ),
          ];
          const slots: Map<string, number> = new Map(
            vertexIds.map((id: string, i: number): [string, number] => [id, i]),
          );
          const positions: Readonly<AutoMovieVector3Tuple>[] = vertexIds.map(
            (id: string): Readonly<AutoMovieVector3Tuple> => {
              const node: (typeof observed.nodes)[number] = nodes.get(id)!;
              if (node.vertices.length === 1)
                return input.verticesMm[node.vertices[0]!]!;
              const a: number = node.vertices[0]!,
                b: number = node.vertices[1]!,
                t: number =
                  (node.scalar - heights[a]!) / (heights[b]! - heights[a]!);
              const from: Readonly<AutoMovieVector3Tuple> =
                  input.verticesMm[a]!,
                to: Readonly<AutoMovieVector3Tuple> = input.verticesMm[b]!;
              return [
                from[0] + (to[0] - from[0]) * t,
                from[1] + (to[1] - from[1]) * t,
                from[2] + (to[2] - from[2]) * t,
              ];
            },
          );
          const triangles: [number, number, number][] = [];
          const triangleSourceFaces: number[] = [];
          for (const id of component.cells) {
            const cell: (typeof observed.cells)[number] = observed.cells[id]!,
              polygon: number[] = cell.nodes.map(
                (raw: string): number => slots.get(byRaw.get(raw)!)!,
              );
            if (cell.orientationFlip) polygon.reverse();
            for (let k: number = 1; k + 1 < polygon.length; k++) {
              triangles.push([polygon[0]!, polygon[k]!, polygon[k + 1]!]);
              triangleSourceFaces.push(cell.face);
            }
          }
          if (featureEdges.length) {
            observeRecoveryAtlasFeatures({
              input,
              name,
              positions,
              triangles,
              vertexIds,
              slots,
              component,
              interval,
              beforeMm,
              afterMm,
              pending,
              inventory,
              outcomes,
              triangleSourceFaces,
              featureEdges,
              failedSelectedComponents,
              incrementUnsupported: (): void => {
                unsupportedComponents++;
              },
            });
            continue;
          }
          const prepared: ReturnType<typeof observeRecoveryAtlasChart> = observeRecoveryAtlasChart({
            occurrences,
            input,
            name,
            positions,
            triangles,
            vertexIds,
            slots,
            component,
            interval,
            beforeMm,
            afterMm,
            pending,
            inventory,
            outcomes,
            annular,
            generalDisk,
            ordered,
          });
          if (prepared.success) continue;
          chartFindings = prepared.errors;
          for (const finding of chartFindings) mark(`chart-correspondence-or-fit: ${finding.reason}`);
        } catch (error) {
          mark(
            `chart-correspondence-or-fit: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      if (reason) {
        unsupportedComponents++;
        outcomes.push({
          component: component.id,
          sourceFaces: component.faces,
          chart: null,
          reason,
          reasons: [...new Set(reasons)],
          ...(chartFindings === undefined ? {} : { findings: chartFindings }),
          creaseWitnessFaces: [...new Set(creaseFaces)],
        });
      }
    }
    const planeOwnership: IObserveRecoveryAtlasPlaneOwnershipItem[] = [];
    function plane(
      face: number,
      coordinateMm: number,
      localOccurrence: string,
    ): void {
      const identity: string = `${face}:${coordinateMm}`;
      if (!planeOwners.has(identity)) planeOwners.set(identity, interval);
      planeOwnership.push({
        identity,
        ownerInterval: planeOwners.get(identity)!,
        localOccurrence,
      });
    }
    for (const cell of observed.cells)
      if (cell.stratum.kind === "plane")
        plane(cell.face, cell.stratum.coordinateMm, `cell:${cell.id}`);
    for (const occurrence of observed.occurrences)
      if (occurrence.side !== "physical")
        plane(
          occurrence.face,
          occurrence.side === "before" ? beforeMm : afterMm,
          `halfedge:${occurrence.id}`,
        );
    privateLedger.push({
      interval,
      beforeMm,
      afterMm,
      candidates,
      cells: observed.cells,
      nodes: observed.nodes,
      occurrences: observed.occurrences,
      aliases: observed.aliases,
      components: observed.components,
      contacts: observed.contacts,
      issues: observed.issues,
      planeOwnership,
      outcomes,
    });
    observe?.({
      phase: "event-chart-observation",
      interval,
      visitedIntervals,
      visitedComponents,
      charts: charts.length,
      patches: patches.length,
      unsupportedComponents,
    });
  }
  return publishRecoveryAtlasObservation({
    input,
    pending,
    boundaryOwner,
    fittedCharts,
    controls,
    patches,
    charts,
    privateLedger,
    representedFaces,
    encounteredFaces,
    failedSelectedComponents,
    sourceNormals,
    inventory,
    order,
    selection,
    visitedIntervalIds,
    visitedIntervals,
    visitedComponents,
    incrementUnsupported: (): void => {
      unsupportedComponents++;
    },
    unsupportedCount: (): number => unsupportedComponents,
    observe,
  });
}

interface IObserveRecoveryAtlasInventoryItem {
  chart: string;
  component: string;
  vertices: number;
  triangles: number;
  boundaryObservations: number;
  feature: boolean;
}

interface IObserveRecoveryAtlasPlaneOwnershipItem {
  identity: string;
  ownerInterval: number;
  localOccurrence: string;
}
