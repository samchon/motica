import type {
  AutoMovieRecoveryBudgetCallback,
  AutoMovieRecoveryCurveData,
  AutoMovieRecoveryCurveFormat,
  IAutoMovieMeshPlaneContour,
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryMeshIncidencePreparation,
  IAutoMovieRecoveryObservationOptions,
  IAutoMovieRecoveryResult,
  IAutoMovieRecoveryScalarIndex,
  IAutoMovieRecoverySectionObservation,
  IAutoMovieRecoverySections,
  IAutoMovieRecoverySectionsInput,
  IAutoMovieRecoverySlabObservation,
  IAutoMovieRecoverySlabPair,
  IAutoMovieRecoverySourceLineage,
  IAutoMovieRecoverySourceTerminal,
  IAutoMovieRecoverySourceTerminalsObservation,
  IAutoMovieRecoveryTerminalSeed,
  IAutoMovieResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { recoverySectionFindings } from "../operation-results/recoverySectionFindings";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import { recoveryCancellation } from "../cancellation/recoveryCancellation";
import { interruptedRecovery } from "../operation-results/interruptedRecovery";
import {
  prepareRecoveryMeshIncidence,
} from "../chart-topology/prepareRecoveryMeshIncidence";
import {
  convertRecoveryCurveBundle,
} from "../curve-conversion/convertRecoveryCurveBundle";
import { createRecoveryPlaneFrame } from "../mesh-measurement/createRecoveryPlaneFrame";
import {
  findRecoverySourceOrientation,
} from "../mesh-measurement/findRecoverySourceOrientation";
import { createRecoveryScalarIndex } from "../scalar-intervals/createRecoveryScalarIndex";
import { observeRecoverySection } from "../section-connectivity/observeRecoverySection";
import {
  observeRecoverySourceSlabs,
} from "../section-connectivity/observeRecoverySourceSlabs";
import {
  observeRecoverySourceTerminals,
} from "../section-connectivity/observeRecoverySourceTerminals";
import { prepareCutExact } from "./prepareCutExact";

/**
 * Cuts registered millimetre triangles at distinct physical planes.
 *
 * Keeps requested order and appends explicit probe cuts. Open contacts, local
 * failures or unsupported terminal or slab evidence produce `partial` .
 * Admission, execution and cancellation failures return diagnostics without
 * sections.
 */
export function observeRecoverySections<
  Format extends AutoMovieRecoveryCurveFormat,
>(
  input: IAutoMovieRecoverySectionsInput,
  options: Pick<
    IAutoMovieRecoveryObservationOptions<Format>,
    | "curveFormat"
    | "cancelled"
    | "onProgress"
    | "onSourceLineage"
    | "onSourceSlab"
  >,
): IAutoMovieRecoveryResult<
  AutoMovieRecoveryCurveData<IAutoMovieRecoverySections, Format>
> {
  const operator: IAutoMovieRecoveryResult<never>["operator"] =
    "physical-sections-v1";
  const cancellation: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  try {
    if (pollRecoveryCancellation(cancellation))
      return interruptedRecovery(operator, recoveryCancellation("section-admission"));
    if (
      input.coordinatesMm.length === 0 ||
      new Set(input.coordinatesMm).size !== input.coordinatesMm.length ||
      input.verticesMm.length === 0 ||
      input.triangles.length === 0 ||
      !Array.from(input.triangles).every((t: number[]): boolean =>
        [0, 1, 2].every(
          (i: number): boolean => t[i]! >= 0 && t[i]! < input.verticesMm.length,
        ),
      ) ||
      input.toleranceMm <= 0 ||
      input.maxSpans < 1 ||
      input.cornerDegrees <= 0 ||
      input.cornerDegrees >= 180 ||
      (input.terminalSeeds !== undefined &&
        !Array.from(input.terminalSeeds).every(
          (seed: IAutoMovieRecoveryTerminalSeed): boolean =>
            input.coordinatesMm.includes(seed.coordinateMm) &&
            seed.loopIndex >= 0,
        )) ||
      (input.slabPairs !== undefined &&
        !Array.from(input.slabPairs).every(
          (pair: IAutoMovieRecoverySlabPair): boolean =>
            pair.beforeMm < pair.afterMm &&
            input.coordinatesMm.includes(pair.beforeMm) &&
            input.coordinatesMm.includes(pair.afterMm),
        ))
    )
      return terminateRecovery(
        operator,
        "refused",
        [
          "Named distinct plane coordinates, registered triangles, physical frame, supported basis and valid fit policy are required",
        ],
      );

    const registered: ReturnType<typeof createRecoveryPlaneFrame> = createRecoveryPlaneFrame(
      [0, 0, 0],
      input.axis,
      input.reference,
      "$input.axis",
    );
    if (!registered.success) return interruptedRecovery(operator, registered);
    const frame: IAutoMoviePlaneFrame = registered.value;
    if (
      ![frame.n, frame.u, frame.v].every(
        (axis: [number, number, number]): boolean => Math.hypot(...axis) > 0,
      )
    )
      throw new Error("Section frame has no nonzero axis");
    options.onProgress?.("fixed-sections", 0, input.coordinatesMm.length);
    if (pollRecoveryCancellation(cancellation))
      return interruptedRecovery(operator, recoveryCancellation("fixed-sections"));
    const prepared: IAutoMovieRecoveryMeshIncidencePreparation.IResult =
      prepareRecoveryMeshIncidence(input, input.verticesMm);
    const heights: number[] = input.verticesMm.map(
      (p: [number, number, number]): number =>
        p[0] * frame.n[0] + p[1] * frame.n[1] + p[2] * frame.n[2],
    );
    const index: IAutoMovieRecoveryScalarIndex.ICreateResult =
      createRecoveryScalarIndex(input.triangles, heights);
    const slice: (
      plane: IAutoMoviePlaneFrame,
      level: number,
      candidates?: readonly number[],
      select?: (triangle: number) => boolean,
    ) => IAutoMovieMeshPlaneContour[] = prepareCutExact(
      prepared.mesh,
      heights,
      input.includeExactSourceLineage === true ||
        (input.slabPairs?.length ?? 0) > 0,
    );
    const orientation: (
      plane: IAutoMoviePlaneFrame,
      polyline: IAutoMovieMeshPlaneContour,
    ) => number = findRecoverySourceOrientation(
      prepared.mesh,
      input.sourceOrientationSign,
    );
    const sections: IAutoMovieRecoverySections["sections"] = [];
    const reports: IAutoMovieRecoverySections["reports"] = [];
    const seedObservations: IAutoMovieRecoverySourceTerminalsObservation.IInput["seeds"][number][] =
      [];
    const publications: IAutoMovieRecoverySourceLineage[] = [];
    let observations: number = 0,
      spans: number = 0;
    const coordinates: number[] = [...input.coordinatesMm];
    let terminals: IAutoMovieRecoverySourceTerminal[] | undefined;
    function observation(
      coverage: IAutoMovieRecoveryResult.Coverage,
      failure?: IAutoMovieResult.IFailure<unknown, IAutoMovieRecoveryError>,
    ): IAutoMovieRecoveryResult<AutoMovieRecoveryCurveData<IAutoMovieRecoverySections, Format>> {
      const value: IAutoMovieRecoverySections = {
        name: input.name,
        axis: [...input.axis],
        reference: [...input.reference],
        frame: {
          originMm: [...frame.origin],
          n: [...frame.n],
          u: [...frame.u],
          v: [...frame.v],
        },
        sections,
        reports,
        policy: {
          toleranceMm: input.toleranceMm,
          maxSpans: input.maxSpans,
          exactCoordinateAliases: input.exactCoordinateAliases,
          sourceOrientationSign: input.sourceOrientationSign,
          cornerDegrees: input.cornerDegrees,
        },
        summary: { sections: sections.length, observations, spans },
        ...(terminals === undefined ? {} : { terminals }),
      };
      return completeRecovery(
        operator,
        coverage,
        convertRecoveryCurveBundle(value, options.curveFormat),
        [
          "Selected plane observations only; no intervening topology, source surface fidelity or anatomical correspondence is established",
          ...reports.flatMap(
            (report: IAutoMovieRecoverySections["reports"][number]): string[] =>
              report.diagnostics,
          ),
          ...(terminals?.flatMap(
            (terminal: IAutoMovieRecoverySourceTerminal): string[] =>
              terminal.diagnostics,
          ) ?? []),
        ],
        [
          ...recoverySectionFindings(reports, "sections"),
          ...(failure?.warnings ?? []),
          ...(failure?.errors ?? []),
        ],
      );
    }
    function interrupted(
      failure: IAutoMovieResult.IFailure<unknown, IAutoMovieRecoveryError>,
    ): IAutoMovieRecoveryResult<AutoMovieRecoveryCurveData<IAutoMovieRecoverySections, Format>> {
      return sections.length === 0
        ? interruptedRecovery(operator, { ...failure, value: null })
        : observation("partial", failure);
    }
    for (
      let planeIndex: number = 0;
      planeIndex < coordinates.length;
      planeIndex++
    ) {
      const coordinateMm: number = coordinates[planeIndex]!;
      if (pollRecoveryCancellation(cancellation))
        return interrupted(recoveryCancellation("fixed-sections"));
      const plane: IAutoMoviePlaneFrame = {
        ...frame,
        origin: [
          frame.n[0] * coordinateMm,
          frame.n[1] * coordinateMm,
          frame.n[2] * coordinateMm,
        ],
      };
      const observation: ReturnType<typeof observeRecoverySection> =
        observeRecoverySection({
          coordinateMm,
          plane,
          contours: slice(plane, coordinateMm, index.cut(coordinateMm)),
          faceEdges: prepared.faceEdges,
          vertexFaces: prepared.vertexFaces,
          orientation,
          policy: input,
          name: input.name,
          onSourceLineage:
            options.onSourceLineage === undefined &&
            input.slabPairs === undefined
              ? undefined
              : (record: IAutoMovieRecoverySourceLineage): AutoMovieRecoveryBudgetCallback.ICheckpointStatus => {
                  if (pollRecoveryCancellation(cancellation))
                    return recoveryCancellation("source-lineage");
                  if (input.slabPairs !== undefined)
                    publications.push({
                      ...record,
                      sourceTriangleIds: [...record.sourceTriangleIds],
                      ...(record.exactSourceTriangleIds === undefined
                        ? {}
                        : {
                            exactSourceTriangleIds: [
                              ...record.exactSourceTriangleIds,
                            ],
                          }),
                      publication: { ...record.publication },
                    });
                  options.onSourceLineage?.(record);
                  return pollRecoveryCancellation(cancellation)
                    ? recoveryCancellation("source-lineage")
                    : undefined;
                },
        });
      if (!observation.success) return interrupted(observation);
      const observed: IAutoMovieRecoverySectionObservation.IResult = observation.value;
      sections.push(observed.section);
      reports.push(observed.report);
      observations += observed.observations;
      spans += observed.spans;
      for (const seed of input.terminalSeeds ?? [])
        if (seed.coordinateMm === coordinateMm) {
          const loop: (typeof observed.section.loops)[number] | undefined =
            observed.section.loops[seed.loopIndex];
          if (!loop)
            throw new Error(
              "Terminal seed refers to no published closed source loop",
            );
          seedObservations.push({
            coordinateMm,
            loopIndex: seed.loopIndex,
            curveName: loop.curve.name,
            faces: observed.faces[seed.loopIndex]!,
          });
        }
      options.onProgress?.(
        "fixed-sections",
        sections.length,
        coordinates.length,
      );
      if (
        input.terminalSeeds !== undefined &&
        planeIndex === input.coordinatesMm.length - 1
      ) {
        const observedTerminals: ReturnType<typeof observeRecoverySourceTerminals> = observeRecoverySourceTerminals({
          prepared,
          heights,
          axis: frame.n,
          seeds: seedObservations,
          checkpoint: (): AutoMovieRecoveryBudgetCallback.ICheckpointStatus =>
            pollRecoveryCancellation(cancellation) ? recoveryCancellation("source-terminals") : undefined,
        });
        if (!observedTerminals.success) {
          terminals = observedTerminals.value ?? undefined;
          return interrupted(observedTerminals);
        }
        terminals = observedTerminals.value;
        const present: Set<number> = new Set(coordinates);
        const extra: number[] = [];
        for (const terminal of terminals)
          for (const coordinate of terminal.coordinatesMm)
            if (!present.has(coordinate)) {
              present.add(coordinate);
              extra.push(coordinate);
            }
        extra.sort((a: number, b: number): number => a - b);
        coordinates.push(...extra);
      }
    }
    let slabPartial: boolean = false;
    if (input.slabPairs !== undefined) {
      const observedSlabs: ReturnType<typeof observeRecoverySourceSlabs> = observeRecoverySourceSlabs({
        prepared,
        heights,
        axis: frame.n,
        exactCoordinateAliases: input.exactCoordinateAliases,
        index,
        pairs: input.slabPairs,
        sectionCoordinatesMm: coordinates,
        publications,
        checkpoint: (): AutoMovieRecoveryBudgetCallback.ICheckpointStatus =>
          pollRecoveryCancellation(cancellation) ? recoveryCancellation("source-slabs") : undefined,
        observe: (slab: IAutoMovieRecoverySlabObservation): AutoMovieRecoveryBudgetCallback.ICheckpointStatus => {
          if (pollRecoveryCancellation(cancellation))
            return recoveryCancellation("source-slabs");
          slabPartial ||=
            slab.issues.length > 0 ||
            slab.events.some(
              (event: (typeof slab.events)[number]): boolean =>
                !event.qualified,
            ) ||
            slab.ports.some(
              (port: (typeof slab.ports)[number]): boolean =>
                port.status === "missing" || port.status === "ambiguous",
            ) ||
            slab.components.some(
              (component: (typeof slab.components)[number]): boolean =>
                !component.topology.manifold ||
                component.topology.orientable !== true,
            );
          options.onSourceSlab?.(slab);
          return pollRecoveryCancellation(cancellation) ? recoveryCancellation("source-slabs") : undefined;
        },
      });
      if (!observedSlabs.success) return interrupted(observedSlabs);
    }
    if (pollRecoveryCancellation(cancellation))
      return interrupted(recoveryCancellation("section-publication"));
    const partial: boolean =
      slabPartial ||
      reports.some(
        (report: IAutoMovieRecoverySections["reports"][number]): boolean =>
          report.open.length > 0 ||
          report.isolatedContactsMm.length > 0 ||
          report.diagnostics.length > 0,
      ) ||
      (terminals?.some(
        (terminal: IAutoMovieRecoverySourceTerminal): boolean =>
          !terminal.singleTipQualified,
      ) ??
        false);
    return observation(partial ? "partial" : "complete");
  } catch (error: unknown) {
    return terminateRecovery(
      operator,
      "failed",
      [error instanceof Error ? error.message : String(error)],
    );
  }
}
