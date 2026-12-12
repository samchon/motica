import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryAnnularChartPreparation,
  IAutoMovieRecoveryAtlasObservationChart,
  IAutoMovieRecoveryAtlasObservationInput,
  IAutoMovieRecoveryChartBoundaryChordsRefinement,
  IAutoMovieRecoveryChartInventory,
  IAutoMovieRecoveryDiskChart,
  IAutoMovieRecoveryEventRegion,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryMultiBoundaryChart,
  IAutoMovieRecoveryPendingChartObservation,
  IAutoMovieRecoverySourceComponent,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  refineRecoveryChartBoundaryChords,
} from "../chart-boundaries/refineRecoveryChartBoundaryChords";
import {
  analyzeRecoveryMultiBoundaryChart,
} from "../chart-topology/analyzeRecoveryMultiBoundaryChart";
import {
  prepareRecoveryAnnularChart,
} from "../chart-topology/prepareRecoveryAnnularChart";
import { prepareRecoveryDiskChart } from "../chart-topology/prepareRecoveryDiskChart";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import type { IRecoveryPreparedChartBatchItem } from "./IRecoveryPreparedChartBatchItem";

/**
 * Prepare the selected ordinary annulus, four-sided source chart or general
 * disk for a later common boundary-network pass.
 */
export function observeRecoveryAtlasChart(
  context: IAutoMovieRecoveryAtlasObservationChart.IContext,
): IAutoMovieResult<null, IAutoMovieRecoveryError.IAdmission> {
  let {
    positions,
    triangles,
  }: {
    occurrences: Map<
      string,
      IAutoMovieRecoveryEventRegion.IResult["occurrences"][number]
    >;
    input: IAutoMovieRecoveryAtlasObservationInput;
    name: string;
    positions: Readonly<AutoMovieVector3Tuple>[];
    triangles: [number, number, number][];
    vertexIds: string[];
    slots: Map<string, number>;
    component: IAutoMovieRecoverySourceComponent;
    interval: number;
    beforeMm: number;
    afterMm: number;
    pending: IAutoMovieRecoveryPendingChartObservation[];
    inventory: IAutoMovieRecoveryChartInventory[];
    outcomes: object[];
    annular: boolean;
    generalDisk: boolean;
    ordered: { side: "before" | "after" | "physical"; nodes: string[] }[];
  } = context;
  const {
    occurrences,
    input,
    name,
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
  }: {
    occurrences: Map<
      string,
      IAutoMovieRecoveryEventRegion.IResult["occurrences"][number]
    >;
    input: IAutoMovieRecoveryAtlasObservationInput;
    name: string;
    positions: Readonly<AutoMovieVector3Tuple>[];
    triangles: [number, number, number][];
    vertexIds: string[];
    slots: Map<string, number>;
    component: IAutoMovieRecoverySourceComponent;
    interval: number;
    beforeMm: number;
    afterMm: number;
    pending: IAutoMovieRecoveryPendingChartObservation[];
    inventory: IAutoMovieRecoveryChartInventory[];
    outcomes: object[];
    annular: boolean;
    generalDisk: boolean;
    ordered: { side: "before" | "after" | "physical"; nodes: string[] }[];
  } = context;
  let sides: [number[], number[], number[], number[]],
    keys: string[] = vertexIds,
    seam: IRecoveryAtlasObservationChartSeam | null = null;
  let insertions: IRecoveryPreparedChartBatchItem["insertions"] = [];
  let diskConstruction: IRecoveryAtlasObservationChartDiskConstruction | null =
    null;
  if (annular) {
    const cycles: IRecoveryAtlasObservationChartCycle[] = [];
    for (const [index, cycle] of component.cycles.entries()) {
        const labels: Set<string> = new Set(
          cycle.occurrences.map(
            (row: (typeof cycle.occurrences)[number]): string =>
              occurrences.get(row.id)!.side,
          ),
        );
        if (
          labels.size !== 1 ||
          (!labels.has("before") && !labels.has("after"))
        )
          return refuseRecoveryAdmission(`$input.component.cycles[${index}]`, [...labels],
            "One complete boundary cycle on either cut plane.", "An ordinary annulus requires one complete boundary on each cut plane",
            "Keep the registered lower and upper cut cycles distinct.");
        cycles.push({
          side: labels.has("before") ? "before" : "after",
          nodes: cycle.nodes.map((id: string): number => slots.get(id)!),
        });
    }
    const before: (typeof cycles)[number] | undefined = cycles.find(
      (cycle: (typeof cycles)[number]): boolean => cycle.side === "before",
    ),
      after: (typeof cycles)[number] | undefined = cycles.find(
        (cycle: (typeof cycles)[number]): boolean => cycle.side === "after",
      );
    if (!before || !after)
      return refuseRecoveryAdmission("$input.component.cycles", cycles.map(({ side }): string => side),
        "A lower and an upper source boundary.", "An annulus must join distinct lower and upper cut cycles",
        "Supply the two boundaries on opposite cut planes.");
    const prepared: ReturnType<typeof prepareRecoveryAnnularChart> =
      prepareRecoveryAnnularChart({
        verticesMm: positions,
        triangles,
        vertexKeys: keys,
        before: before.nodes,
        after: after.nodes,
      });
    if (!prepared.success) return prepared;
    const cut: IAutoMovieRecoveryAnnularChartPreparation.IResult = prepared.value;
    positions = cut.verticesMm;
    triangles = cut.triangles;
    keys = cut.vertexKeys;
    sides = cut.sides;
    seam = { path: cut.seam, lengthMm: cut.seamLengthMm };
  } else if (generalDisk) {
    let boundaryCycle: number[] = component.cycles[0]!.nodes.map(
      (id: string): number => slots.get(id)!,
    );
    let cutEdges: number = 0,
      duplicatedFanVertices: number = 0,
      sourceAreaDifferenceMm2: number = 0;
    if (component.cycles.length > 1) {
      const cut: IAutoMovieRecoveryMultiBoundaryChart.IResult =
        analyzeRecoveryMultiBoundaryChart({
          verticesMm: positions,
          triangles,
          vertexKeys: keys,
          cycles: component.cycles.map(
            (cycle: (typeof component.cycles)[number]): number[] =>
              cycle.nodes.map((id: string): number => slots.get(id)!),
          ),
        });
      positions = cut.verticesMm;
      triangles = cut.triangles;
      keys = cut.vertexKeys;
      boundaryCycle = cut.boundaryCycle;
      cutEdges = cut.cutEdges;
      duplicatedFanVertices = cut.duplicatedFanVertices;
      sourceAreaDifferenceMm2 = cut.sourceAreaDifferenceMm2;
    }
    const disk: IAutoMovieRecoveryDiskChart.IResult = prepareRecoveryDiskChart({
      verticesMm: positions,
      triangles,
      vertexKeys: keys,
      boundaryCycle,
      cornerDegrees: input.cornerDegrees,
    });
    sides = disk.sides;
    insertions = disk.insertedBoundaryVertices;
    const refinement: ReturnType<typeof refineRecoveryChartBoundaryChords> =
      refineRecoveryChartBoundaryChords(disk);
    if (!refinement.success) return refinement;
    const refined: IAutoMovieRecoveryChartBoundaryChordsRefinement.IResult = refinement.value;
    positions = refined.verticesMm;
    triangles = refined.triangles;
    keys = refined.vertexKeys;
    diskConstruction = {
      cutEdges,
      duplicatedFanVertices,
      insertedBoundaryVertices: disk.insertedBoundaryVertices.length,
      subdividedFixedSideChords: refined.subdividedChords,
      perimeterMm: disk.cornerRule.perimeterMm,
      anchorTurningDegrees: disk.cornerRule.anchorTurningDegrees,
      sourceAreaDifferenceMm2,
    };
  } else {
    function side(i: 0 | 1 | 2 | 3): number[] {
      return (i < 2 ? ordered[i]!.nodes : [...ordered[i]!.nodes].reverse()).map(
        (id: string): number => slots.get(id)!,
      );
    }
    sides = [side(0), side(1), side(2), side(3)];
  }
  if (input.inventoryOnly) {
    inventory.push({
      chart: name,
      component: name,
      vertices: positions.length,
      triangles: triangles.length,
      boundaryObservations: sides.reduce(
        (sum: number, side: number[]): number => sum + side.length,
        0,
      ),
      feature: false,
    });
    outcomes.push({
      component: component.id,
      chart: null,
      sourceFaces: component.faces,
      reason: "inventory-only-candidate-not-fitted",
    });
    return { success: true, value: null };
  }
  pending.push({
    chart: {
      name,
      verticesMm: positions,
      triangles,
      physicalKeys: keys,
      sides,
      insertions,
    },
    interval,
    beforeMm,
    afterMm,
    component: component.id,
    sourceFaces: [...component.faces],
    sourceChart: annular
      ? "annulus-cut-at-private-edge-seam"
      : generalDisk
        ? component.cycles.length > 1
          ? "multi-boundary-cutgraph-four-arc-disk"
          : "physical-arclength-four-arc-disk"
        : "four-natural-side-disk",
    diskConstruction: {
      ...diskConstruction,
      seam: seam
        ? {
            observedEdges: seam.path.length - 1,
            physicalLengthMm: seam.lengthMm,
            privateAddressesPublished: false,
          }
        : null,
    },
    externalBoundaryAuthorityQualified: !generalDisk,
    outcomes,
  });
  return { success: true, value: null };
}

interface IRecoveryAtlasObservationChartSeam {
  path: number[];
  lengthMm: number;
}

interface IRecoveryAtlasObservationChartDiskConstruction {
  cutEdges: number;
  duplicatedFanVertices: number;
  insertedBoundaryVertices: number;
  subdividedFixedSideChords: number;
  perimeterMm: number;
  anchorTurningDegrees: number;
  sourceAreaDifferenceMm2: number;
}

interface IRecoveryAtlasObservationChartCycle {
  side: "before" | "after";
  nodes: number[];
}
