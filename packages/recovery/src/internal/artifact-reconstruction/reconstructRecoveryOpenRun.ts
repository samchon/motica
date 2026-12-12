import { AutoMovieEngineCurveGrid64 } from "@automovie/engine";
import type {
  IAutoMovieCubicBezierCurve64,
  IAutoMovieCurveGrid64,
  IAutoMovieRecoveryLocalContinuationPreparation,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoveryOpenArcAddress,
  IAutoMovieRecoveryOpenContinuation,
  IAutoMovieRecoveryOpenContinuationEdge,
  IAutoMovieRecoveryOpenReconstruction,
  IAutoMovieRecoveryOpenRunDescription,
  IAutoMovieRecoveryReconstruction,
} from "@automovie/interface";

import { describeRecoveryOpenRun } from "../section-connectivity/describeRecoveryOpenRun";
import {
  normalizeRecoveryOpenPath,
} from "../section-connectivity/normalizeRecoveryOpenPath";
import {
  prepareRecoveryLocalContinuation,
} from "../section-connectivity/prepareRecoveryLocalContinuation";
import { reconstructRecovery } from "./reconstructRecovery";

/** Reconstructs source-free open surfaces in metres from saved cubics. */
export function reconstructRecoveryOpenRun(
  bundle: IAutoMovieRecoveryMeshSections,
  graph: IAutoMovieRecoveryOpenContinuation,
): IAutoMovieRecoveryOpenReconstruction.IResult {
  const {
    key,
    incoming,
    outgoing,
    pairs,
    unsupportedGroups,
  }: IAutoMovieRecoveryLocalContinuationPreparation.IResult =
    prepareRecoveryLocalContinuation(bundle, graph);
  const base: IAutoMovieRecoveryReconstruction = reconstructRecovery(bundle);
  const construction: IAutoMovieRecoveryOpenReconstruction.IResult["construction"] =
    [...base.construction];
  const diagnostics: string[] = [
    ...base.diagnostics,
    ...graph.diagnostics,
    "Closed-only unresolved records are preserved independently; open continuation can supply additional surfaces for those previously unrepresented observations.",
    "Open surfaces use one normalized phase chart and station PCHIP per maximal run; neither source injectivity nor global path C1/G1 or surface error is certified.",
  ];
  const openReports: IAutoMovieRecoveryOpenReconstruction.IResult["openReports"] =
    { runs: [], pairs, unsupportedGroups, generatedRuns: 0 };
  for (const edge of outgoing.values()) {
    if (incoming.has(key(edge.before))) continue;
    const nodes: IAutoMovieRecoveryOpenArcAddress[] = [edge.before];
    const reversals: boolean[] = [
      graph.orientations[edge.before.section]![edge.before.arc] === -1,
    ];
    let current: IAutoMovieRecoveryOpenContinuationEdge | undefined = edge;
    while (current) {
      const previousReversal: boolean = reversals.at(-1)!;
      nodes.push(current.after);
      reversals.push(previousReversal !== current.reverse);
      current = outgoing.get(key(current.after));
    }
    const id: string = `recovery.open.${key(nodes[0]!)}`;
    const metadata: IAutoMovieRecoveryOpenRunDescription.IResult =
      describeRecoveryOpenRun(bundle, nodes);
    diagnostics.push(
      ...metadata.diagnostics.map(
        (message: string): string => `${id}: ${message}`,
      ),
    );
    const record: (typeof openReports.runs)[number] = {
      id,
      firstSection: nodes[0]!.section,
      lastSection: nodes.at(-1)!.section,
      curves: metadata.curves,
      generated: false,
      reason: null,
      vertices: 0,
      triangles: 0,
      omittedZeroAreaTriangles: 0,
      unresolvedVertexNormals: 0,
      isolatedVertices: 0,
      overflowedNormalSums: 0,
    };
    try {
      const paths: IAutoMovieCubicBezierCurve64[] = nodes.map(
        (
          n: IAutoMovieRecoveryOpenArcAddress,
          i: number,
        ): IAutoMovieCubicBezierCurve64 =>
          normalizeRecoveryOpenPath(
            bundle.reports[n.section]!.open[n.arc]!.curve,
            reversals[i]!,
          ),
      );
      const guides: Set<number> = new Set([0, 1]);
      for (const path of paths) {
        let phase: number = 0;
        for (const width of path.phaseIntervals) {
          phase += width;
          guides.add(phase);
        }
      }
      const prepared: ReturnType<typeof AutoMovieEngineCurveGrid64.tessellate> =
        AutoMovieEngineCurveGrid64.tessellate({
          name: id,
          topologyDomain: id,
          stations: nodes.map(
            (n: IAutoMovieRecoveryOpenArcAddress): number =>
              bundle.loft.sections[n.section]!.coordinateMm,
          ),
          paths,
          resolutionMm: graph.resolutionMm,
          guides: [...guides].sort((a: number, b: number): number => a - b),
          maxVertices: graph.maxVerticesPerRun,
        });
      if (!prepared.success) {
        record.findings = [...prepared.errors, ...(prepared.warnings ?? [])];
        record.reason = prepared.errors.map(({ reason }): string => reason).join("\n");
        diagnostics.push(`${id}: open grid unresolved: ${record.reason}`);
        openReports.runs.push(record);
        continue;
      }
      if (prepared.warnings !== undefined) record.findings = prepared.warnings;
      const grid: IAutoMovieCurveGrid64.IResult = prepared.value;
      base.model.parts.push({
        id,
        name: null,
        geometry: { type: "mesh", mesh: grid.mesh },
        material: null,
        attachedBone: null,
        transform: null,
      });
      for (const line of grid.construction.lines) construction.push(line);
      record.generated = true;
      record.vertices = grid.counts.vertices;
      record.triangles = grid.counts.triangles;
      record.omittedZeroAreaTriangles = grid.counts.omittedZeroAreaTriangles;
      openReports.generatedRuns++;
      record.unresolvedVertexNormals = grid.counts.unresolvedVertexNormals;
      record.isolatedVertices = grid.counts.isolatedVertices;
      record.overflowedNormalSums = grid.counts.overflowedNormalSums;
      if (record.unresolvedVertexNormals)
        diagnostics.push(
          `${id}: ${record.unresolvedVertexNormals} vertex normals remain unqualified, including ${record.isolatedVertices} isolated vertices and ${record.overflowedNormalSums} overflowed normal sums; geometry remains displayed`,
        );
      for (let i: number = 0; i < nodes.length; i++) {
        const n: IAutoMovieRecoveryOpenArcAddress = nodes[i]!,
          sign: 1 | -1 | null = graph.orientations[n.section]![n.arc]!;
        if (sign === null || sign < 0 !== reversals[i])
          diagnostics.push(
            `${id}: source material orientation is unqualified at saved open arc ${key(n)}; geometry remains displayed`,
          );
      }
    } catch (failure: unknown) {
      record.reason =
        failure instanceof Error ? failure.message : String(failure);
      diagnostics.push(`${id}: open grid unresolved: ${record.reason}`);
    }
    openReports.runs.push(record);
  }
  return { ...base, construction, diagnostics, openReports };
}
