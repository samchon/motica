import type {
  AutoMovieRecoveryBudgetCallback,
  AutoMovieVector3Tuple,
  IAutoMovieContourLoft64,
  IAutoMovieMeshCriticalVertex,
  IAutoMovieMeshPlaneContour,
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryCriticalBracketsPreparation,
  IAutoMovieRecoveryInput,
  IAutoMovieRecoveryMeshIncidencePreparation,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryScalarIndex,
  IAutoMovieRecoverySourceLineage,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  prepareRecoveryMeshIncidence,
} from "../chart-topology/prepareRecoveryMeshIncidence";
import { createRecoveryPlaneFrame } from "../mesh-measurement/createRecoveryPlaneFrame";
import {
  findRecoveryCriticalVertices,
} from "../mesh-measurement/findRecoveryCriticalVertices";
import {
  findRecoverySourceOrientation,
} from "../mesh-measurement/findRecoverySourceOrientation";
import {
  createRecoveryObservationPolicy,
} from "../mesh-observations/createRecoveryObservationPolicy";
import { prepareCutExact } from "../mesh-observations/prepareCutExact";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { createRecoveryScalarIndex } from "../scalar-intervals/createRecoveryScalarIndex";
import { observeRecoverySection } from "./observeRecoverySection";
import { prepareRecoveryCriticalBrackets } from "./prepareRecoveryCriticalBrackets";
import { prepareRecoverySlabGraph } from "./prepareRecoverySlabGraph";

/**
 * Extract cubic contour observations from a registered source mesh in
 * millimetres at automatic stations and critical brackets.
 */
export function extractRecoveryMeshSections(
  input: IAutoMovieRecoveryInput,
  progress?: AutoMovieRecoveryBudgetCallback.Progress,
  sectionLimit?: number,
  onSourceLineage?: (observation: IAutoMovieRecoverySourceLineage) => AutoMovieRecoveryBudgetCallback.ICheckpointStatus,
): IAutoMovieResult<IAutoMovieRecoveryMeshSections, IAutoMovieRecoveryError.IInterruption | IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryMeshSections | null> {
  if (sectionLimit !== undefined && sectionLimit < 2)
    return refuseRecoveryAdmission("$input.sectionLimit", sectionLimit,
      "At least two retained automatic stations.", "A checkpoint needs at least two automatic stations",
      "Set sectionLimit to at least two or omit it.");
  if (input.stepMm <= 0)
    return refuseRecoveryAdmission("$input.stepMm", input.stepMm,
      "A positive station step in millimetres.", "Invalid automatic section policy",
      "Provide a positive station step.");
  if (input.cornerDegrees <= 0 || input.cornerDegrees >= 180)
    return refuseRecoveryAdmission("$input.cornerDegrees", input.cornerDegrees,
      "A corner angle strictly between zero and 180 degrees.", "Invalid automatic section policy",
      "Set the corner angle inside the open interval (0, 180).");
  if (input.maxSections < 2)
    return refuseRecoveryAdmission("$input.maxSections", input.maxSections,
      "Capacity for at least two automatic stations.", "Invalid automatic section policy",
      "Allow at least two sections.");
  const registered: ReturnType<typeof createRecoveryPlaneFrame> = createRecoveryPlaneFrame(
    [0, 0, 0],
    input.axis,
    input.reference,
    "$input.axis",
  );
  if (!registered.success) return registered;
  const frame: IAutoMoviePlaneFrame = registered.value;
  const vertices: typeof input.verticesMm = input.verticesMm;
  if (vertices.length === 0)
    return refuseRecoveryAdmission("$input.verticesMm", 0, "A nonempty registered mesh.",
      "Physical mesh positions required", "Supply the source mesh positions in millimetres.");
  if (input.triangles.length === 0)
    return refuseRecoveryAdmission("$input.triangles", 0, "A nonempty source face list.",
      "Valid source triangle addresses required", "Supply the registered vertex addresses of the source triangles.");
  for (const [face, triangle] of input.triangles.entries()) {
    for (const [corner, index] of triangle.entries())
      if (index < 0 || index >= vertices.length)
        return refuseRecoveryAdmission(`$input.triangles[${face}][${corner}]`, index,
          `A source vertex address in [0, ${vertices.length}).`, "Valid source triangle addresses required",
          "Use an existing registered mesh vertex.");
  }
  const {
    aliases,
    canon,
    mesh,
    faceEdges,
    vertexFaces,
  }: IAutoMovieRecoveryMeshIncidencePreparation.IResult =
    prepareRecoveryMeshIncidence(input, vertices);
  function project(p: Readonly<AutoMovieVector3Tuple>): number {
    return p[0] * frame.n[0] + p[1] * frame.n[1] + p[2] * frame.n[2];
  }
  const scalarHeights: number[] = vertices.map(project);
  const scalarIndex: IAutoMovieRecoveryScalarIndex.ICreateResult = createRecoveryScalarIndex(
    mesh.triangles,
    scalarHeights,
  );
  const slice: (
    plane: IAutoMoviePlaneFrame,
    level: number,
    candidates?: readonly number[],
    select?: (triangle: number) => boolean,
  ) => IAutoMovieMeshPlaneContour[] = prepareCutExact(mesh, scalarHeights);
  const slab: ReturnType<typeof prepareRecoverySlabGraph> = prepareRecoverySlabGraph({
    triangles: mesh.triangles,
    canon,
    heights: scalarHeights,
  });
  if (!slab.success) return slab;
  const heights: number[] = [...new Set(scalarHeights)].sort(
    (a: number, b: number): number => a - b,
  );
  const low: number = heights[0]!,
    high: number = heights[heights.length - 1]!;
  if (high <= low)
    return refuseRecoveryAdmission("$input.axis", { low, high },
      "Positive physical extent along the sweep axis.", "Mesh sweep has no representable physical extent",
      "Choose a sweep axis with distinct source heights.");
  const nominal: number = Math.ceil((high - low) / input.stepMm);
  if (nominal > input.maxSections)
    return refuseRecoveryAdmission("$input.maxSections", { required: nominal, limit: input.maxSections },
      "Capacity for the nominal station count.", "Nominal station budget exhausted",
      "Increase the section capacity or increase the station step.");
  const levels: Set<number> = new Set();
  const offset: number = Math.min(input.stepMm / 4, (high - low) / 1000);
  levels.add(low - offset);
  levels.add(high + offset);
  for (let k: number = 0; low + (k + 0.5) * input.stepMm < high; k++) {
    levels.add(low + (k + 0.5) * input.stepMm);
    if (levels.size > input.maxSections)
      return refuseRecoveryAdmission("$input.maxSections", { required: levels.size, limit: input.maxSections },
        "Capacity for the end and regular stations.", "Automatic station budget exhausted",
        "Allow space for both end stations and the regular station grid.");
  }
  const diagnostics: string[] = [
    "Cut convention: unmodified binary64 signed distances; exact-zero vertices and coplanar patch boundaries are retained. Signs and intersections are not certified predicates.",
    "Exact positional aliases can join touching components; they establish incidence only and displace no positions.",
    "Face orientation follows the registered material-side sign; mixed shells are not silently repaired.",
    "Within-section estimates do not bound between-section surfaces or certify source embedding.",
  ];
  const topologyGaps: IAutoMovieRecoveryMeshSections["topologyGaps"] = [];
  const criticals: IAutoMovieMeshCriticalVertex[] = findRecoveryCriticalVertices(
    mesh,
    frame.n,
    scalarHeights,
  );
  const {
    unsupportedVertices,
    bracketed,
  }: IAutoMovieRecoveryCriticalBracketsPreparation.IResult =
    prepareRecoveryCriticalBrackets(
      criticals,
      heights,
      input.stepMm,
      levels,
      diagnostics,
      topologyGaps,
    );
  if (levels.size > input.maxSections)
    return refuseRecoveryAdmission("$input.maxSections", { required: levels.size, limit: input.maxSections },
      "Capacity for the automatic stations and identified critical brackets.", "Critical section budget exhausted",
      "Increase the section capacity without omitting the critical brackets.");
  const orientation: (
    plane: IAutoMoviePlaneFrame,
    polyline: IAutoMovieMeshPlaneContour,
  ) => number = findRecoverySourceOrientation(
    mesh,
    input.sourceOrientationSign,
  );
  const cache: Map<number, IExtractRecoveryMeshSectionsCacheEntry> = new Map();
  let observations: number = 0,
    spans: number = 0;
  const plannedLevels: number[] = [...levels].sort(
    (a: number, b: number): number => a - b,
  );
  const requestedLevels: number[] =
    sectionLimit === undefined
      ? plannedLevels
      : plannedLevels.slice(0, sectionLimit);
  const start: AutoMovieRecoveryBudgetCallback.ICheckpointStatus = progress?.("sections", 0, requestedLevels.length);
  if (start?.success === false) return start;
  let stopped: IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IInterruption | IAutoMovieRecoveryError.IAdmission> | undefined;
  for (const coordinateMm of requestedLevels) {
    const plane: IAutoMoviePlaneFrame = {
      ...frame,
      origin: [
        frame.n[0] * coordinateMm,
        frame.n[1] * coordinateMm,
        frame.n[2] * coordinateMm,
      ],
    };
    const contours: IAutoMovieMeshPlaneContour[] = slice(
      plane,
      coordinateMm,
      scalarIndex.cut(coordinateMm),
    );
    const observation: ReturnType<typeof observeRecoverySection> = observeRecoverySection({
      coordinateMm,
      plane,
      contours,
      faceEdges,
      vertexFaces,
      orientation,
      policy: input,
      onSourceLineage,
    });
    if (!observation.success) {
      stopped = observation;
      break;
    }
    const observed: (typeof observation)["value"] = observation.value;
    observations += observed.observations;
    spans += observed.spans;
    cache.set(coordinateMm, observed);
    if (cache.size % 64 === 0 || cache.size === requestedLevels.length) {
      const polled: AutoMovieRecoveryBudgetCallback.ICheckpointStatus = progress?.("sections", cache.size, requestedLevels.length);
      if (polled?.success === false) {
        stopped = polled;
        break;
      }
    }
  }
  if (stopped !== undefined && cache.size < 2) return stopped;
  const retainedLevels: number[] = stopped === undefined ? requestedLevels : [...cache.keys()];
  const events: IAutoMovieContourLoft64.IEvent[] = bracketed.map(
    (
      { event, before, after }: (typeof bracketed)[number],
      i: number,
    ): IAutoMovieContourLoft64.IEvent => ({
      name: `critical.${i}`,
      coordinateMm: event.level,
      beforeMm: before,
      afterMm: after,
      before:
        cache
          .get(before)
          ?.supports.flatMap((s: Set<number>, k: number): number[] =>
            s.has(event.vertex) ? [k] : [],
          ) ?? [],
      after:
        cache
          .get(after)
          ?.supports.flatMap((s: Set<number>, k: number): number[] =>
            s.has(event.vertex) ? [k] : [],
          ) ?? [],
      kind:
        event.lower === 0
          ? "minimum"
          : event.upper === 0
            ? "maximum"
            : "saddle",
      regular:
        event.manifold &&
        !event.flat &&
        ((event.lower === 0 && event.upper === 1) ||
          (event.lower === 1 && event.upper === 0) ||
          (event.lower === 2 && event.upper === 2)),
      terminal: event.lower === 0 || event.upper === 0 ? event.p : null,
    }),
  );
  const declaredEvents: IAutoMovieContourLoft64.IEvent[] = [];
  const unconsumedEvents: IAutoMovieRecoveryMeshSections["unconsumedEvents"] =
    [];
  for (const event of events) {
    if (!cache.has(event.beforeMm) || !cache.has(event.afterMm))
      unconsumedEvents.push({
        event,
        reason:
          "Incomplete station-prefix checkpoint has not observed both event cuts",
      });
    else if (event.before.length + event.after.length > 0)
      declaredEvents.push(event);
    else
      unconsumedEvents.push({
        event,
        reason:
          "Source critical event has no displayable incident closed curve; its preimage remains unsupported",
      });
  }
  const entries: (typeof cache extends Map<number, infer T> ? T : never)[] = [
    ...cache.values(),
  ];
  const intervals: NonNullable<IAutoMovieContourLoft64["intervals"]>[number][] =
    [];
  if (stopped === undefined) {
    const polled: AutoMovieRecoveryBudgetCallback.ICheckpointStatus = progress?.("slabs", 0, entries.length - 1);
    if (polled?.success === false) stopped = polled;
  }
  for (let i: number = 1; stopped === undefined && i < entries.length; i++) {
    const before: (typeof entries)[number] = entries[i - 1]!,
      after: (typeof entries)[number] = entries[i]!;
    const defects: Set<number>[] = [...before.defects, ...after.defects];
    for (const event of criticals)
      if (
        unsupportedVertices.has(event.vertex) &&
        event.level >= before.section.coordinateMm &&
        event.level <= after.section.coordinateMm
      )
        defects.push(vertexFaces.get(event.vertex) ?? new Set());
    const observed: ReturnType<(typeof slab)["value"]> = slab.value({
      beforeMm: before.section.coordinateMm,
      afterMm: after.section.coordinateMm,
      before: before.faces,
      after: after.faces,
      defects,
      candidates: scalarIndex.slab(
        before.section.coordinateMm,
        after.section.coordinateMm,
      ),
    });
    if (!observed.success) {
      stopped = observed;
      break;
    }
    intervals.push({
      beforeMm: before.section.coordinateMm,
      afterMm: after.section.coordinateMm,
      groups: observed.value,
    });
    if (i % 64 === 0 || i === entries.length - 1) {
      const polled: AutoMovieRecoveryBudgetCallback.ICheckpointStatus = progress?.("slabs", i, entries.length - 1);
      if (polled?.success === false) stopped = polled;
    }
  }
  const policy: IAutoMovieRecoveryMeshSections["policy"] =
    createRecoveryObservationPolicy(input);
  const coverage: IAutoMovieRecoveryMeshSections["coverage"] =
    sectionLimit === undefined && stopped === undefined
      ? undefined
      : {
          complete: false,
          plannedSections: plannedLevels.length,
          retainedSections: retainedLevels.length,
          sourceRangeMm: [low, high],
          observedStationRangeMm: [
            retainedLevels[0]!,
            retainedLevels[retainedLevels.length - 1]!,
          ],
          unobservedStationRangeMm:
            retainedLevels.length < plannedLevels.length
              ? [
                  plannedLevels[retainedLevels.length]!,
                  plannedLevels[plannedLevels.length - 1]!,
                ]
              : null,
          missingSourceRangeMm:
            retainedLevels[retainedLevels.length - 1]! < high
              ? [
                  Math.max(low, retainedLevels[retainedLevels.length - 1]!),
                  high,
                ]
              : null,
        };
  if (coverage)
    diagnostics.push(
      "Incomplete computational station-prefix checkpoint: all unobserved source ranges remain missing; no terminal closure is authorized",
    );
  const value: IAutoMovieRecoveryMeshSections = {
    loft: {
      sections: entries.map(
        (s: (typeof entries)[number]): IAutoMovieContourLoft64.ISection =>
          s.section,
      ),
      events: declaredEvents,
      intervals,
      chordToleranceMm: input.chordToleranceMm,
    },
    reports: entries.map(
      (
        s: (typeof entries)[number],
      ): IAutoMovieRecoveryMeshSections["reports"][number] => s.report,
    ),
    diagnostics,
    topologyGaps,
    unconsumedEvents,
    policy,
    summary: {
      observations,
      spans,
      sections: cache.size,
      events: events.length,
      aliases: input.exactCoordinateAliases
        ? vertices.length - aliases.size
        : 0,
    },
    ...(coverage ? { coverage } : {}),
  };
  return stopped === undefined ? { success: true, value } : { ...stopped, value };
}

interface IExtractRecoveryMeshSectionsCacheEntry {
  section: IAutoMovieContourLoft64.ISection;
  report: IAutoMovieRecoveryMeshSections["reports"][number];
  supports: Set<number>[];
  faces: Set<number>[];
  defects: Set<number>[];
}
