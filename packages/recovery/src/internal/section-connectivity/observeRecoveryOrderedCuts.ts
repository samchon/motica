import type {
  AutoMovieVector3Tuple,
  IAutoMovieMeshPlaneContour,
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryMeshIncidencePreparation,
  IAutoMovieRecoveryOrderedContour,
  IAutoMovieRecoveryOrderedCuts,
  IAutoMovieRecoveryOrderedLineage,
  IAutoMovieRecoverySavedSectionCutsBinding,
  IAutoMovieRecoveryScalarIndex,
  IAutoMovieRecoverySourceLineage,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  prepareRecoveryMeshIncidence,
} from "../chart-topology/prepareRecoveryMeshIncidence";
import { createRecoveryPlaneFrame } from "../mesh-measurement/createRecoveryPlaneFrame";
import { prepareCutExact } from "../mesh-observations/prepareCutExact";
import { recoveryFinding } from "../operation-results/recoveryFinding";
import { createRecoveryScalarIndex } from "../scalar-intervals/createRecoveryScalarIndex";
import { bindRecoverySavedSectionCuts } from "./bindRecoverySavedSectionCuts";
import { isRecoverySavedFrame } from "./isRecoverySavedFrame";

/**
 * Reobserve named saved section planes in the original registered millimetre
 * frame.
 */
export function observeRecoveryOrderedCuts(
  input: IAutoMovieRecoveryOrderedLineage.IInput,
): IAutoMovieResult<IAutoMovieRecoveryOrderedCuts, IAutoMovieRecoveryError, IAutoMovieRecoveryOrderedCuts | null> {
  const prepared: IAutoMovieRecoveryMeshIncidencePreparation.IResult =
    prepareRecoveryMeshIncidence(input, input.verticesMm);
  const registered: ReturnType<typeof createRecoveryPlaneFrame> = createRecoveryPlaneFrame(
    [0, 0, 0],
    input.axis,
    input.reference,
    "$input.axis",
  );
  if (!registered.success) return registered;
  const frame: IAutoMoviePlaneFrame = registered.value;
  const physicalFrame: IAutoMovieRecoveryOrderedCuts["frame"] = {
    originMm: [...frame.origin],
    n: [...frame.n],
    u: [...frame.u],
    v: [...frame.v],
  };
  if (
    ![frame.n, frame.u, frame.v].every(
      (v: Readonly<AutoMovieVector3Tuple>): boolean =>
        Math.abs(Math.hypot(...v) - 1) < 1e-10,
    )
  )
    throw new Error("Ordered lineage requires an orthonormal frame");
  if (input.originalTriangleIds.length !== input.triangles.length)
    throw new Error("Original face mapping is not a complete injection");
  const inverse: Map<number, number> = new Map();
  for (let i: number = 0; i < input.originalTriangleIds.length; i++) {
    const id: number = input.originalTriangleIds[i]!;
    if (id < 0 || inverse.has(id))
      throw new Error("Original face mapping is not a complete injection");
    inverse.set(id, i);
  }
  function local(ids: readonly number[]): IAutoMovieResult<number[], IAutoMovieRecoveryError, null> {
    const mapped: number[] = [];
    for (const id of ids) {
      const value: number | undefined = inverse.get(id);
      if (value === undefined)
        return {
          success: false,
          value: null,
          errors: [recoveryFinding(
            "$input.savedSections",
            "saved-section-binding",
            `Saved lineage face ${id} is outside the declared source selection`,
          )],
        };
      mapped.push(value);
    }
    return { success: true, value: mapped };
  }
  const heights: number[] = input.verticesMm.map(
    (p: Readonly<AutoMovieVector3Tuple>): number =>
      p[0] * frame.n[0] + p[1] * frame.n[1] + p[2] * frame.n[2],
  );
  const index: IAutoMovieRecoveryScalarIndex.ICreateResult =
    createRecoveryScalarIndex(input.triangles, heights);
  const cut: (
    plane: IAutoMoviePlaneFrame,
    level: number,
    candidates?: readonly number[],
    select?: (triangle: number) => boolean,
  ) => IAutoMovieMeshPlaneContour[] = prepareCutExact(
    prepared.mesh,
    heights,
    true,
    true,
  );
  const value: IAutoMovieRecoveryOrderedCuts = {
    name: input.name,
    sourceIdentity: input.sourceIdentity,
    sourceSelectionIdentity: input.sourceSelectionIdentity,
    frame: physicalFrame,
    sections: [],
  };
  function refuse(
    errors: readonly IAutoMovieRecoveryError[],
  ): IAutoMovieResult.IFailure<IAutoMovieRecoveryOrderedCuts | null, IAutoMovieRecoveryError> {
    return { success: false, value: value.sections.length === 0 ? null : value, errors };
  }
  const seen: Set<number> = new Set();
  for (const saved of input.savedSections) {
    if (
      seen.has(saved.coordinateMm) ||
      saved.sourceIdentity !== input.sourceIdentity ||
      saved.sourceSelectionIdentity !== input.sourceSelectionIdentity ||
      saved.exactCoordinateAliases !== input.exactCoordinateAliases ||
      !isRecoverySavedFrame(saved.frame, frame)
    )
      return refuse([recoveryFinding(
        "$input.savedSections",
        "saved-section-binding",
        `Saved ordered cut ${saved.coordinateMm} has a duplicate plane or foreign source/frame binding`,
      )]);
    seen.add(saved.coordinateMm);
    const plane: IAutoMoviePlaneFrame = {
      ...frame,
      origin: [
        frame.n[0] * saved.coordinateMm,
        frame.n[1] * saved.coordinateMm,
        frame.n[2] * saved.coordinateMm,
      ],
    };
    const raw: IAutoMovieMeshPlaneContour[] = cut(
      plane,
      saved.coordinateMm,
      index.cut(saved.coordinateMm),
    );
    const sourceLineage: IAutoMovieRecoverySourceLineage[] = [];
    for (const row of saved.sourceLineage) {
      const source: ReturnType<typeof local> = local(row.sourceTriangleIds);
      if (!source.success) return refuse(source.errors);
      const exact: ReturnType<typeof local> | undefined =
        row.exactSourceTriangleIds === undefined ? undefined : local(row.exactSourceTriangleIds);
      if (exact?.success === false) return refuse(exact.errors);
      sourceLineage.push({
        ...row,
        sourceTriangleIds: source.value,
        ...(exact === undefined ? {} : { exactSourceTriangleIds: exact.value }),
      });
    }
    const bound: IAutoMovieRecoverySavedSectionCutsBinding.IResult =
      bindRecoverySavedSectionCuts({
        saved: { ...saved, sourceLineage },
        contours: raw,
        prepared,
        checkpoint: (): undefined => undefined,
      });
    if (!bound.success) return refuse(bound.errors);
    const section = bound.value;
    if (section === null) throw new Error("Saved section binding produced no section.");
    const contours: IAutoMovieRecoveryOrderedContour[] = raw.map(
      (
        c: (typeof raw)[number],
        contourIndex: number,
      ): IAutoMovieRecoveryOrderedContour => {
        const cumulative: number[] = [0];
        for (let i: number = 1; i < c.pts.length; i++)
          cumulative.push(
            cumulative.at(-1)! + distance(c.pts[i - 1]!.p, c.pts[i]!.p),
          );
        const expected: number = c.closed
          ? c.pts.length
          : Math.max(0, c.pts.length - 1);
        if ((c.orderedSegments?.length ?? 0) !== expected)
          throw new Error(
            "The official cutter omitted an ordered source segment",
          );
        const segments: IAutoMovieRecoveryOrderedContour["segments"] = (
          c.orderedSegments ?? []
        ).map(
          (
            s: NonNullable<typeof c.orderedSegments>[number],
            i: number,
          ): IAutoMovieRecoveryOrderedContour["segments"][number] => {
            const to: number = (i + 1) % c.pts.length;
            const startMm: number = cumulative[i]!;
            const endMm: number =
              to === 0
                ? startMm + distance(c.pts[i]!.p, c.pts[0]!.p)
                : cumulative[to]!;
            return {
              id: s.id,
              from: i,
              to,
              startMm,
              endMm,
              originalTriangleIds: s.sourceTriangleIds.map(
                (id: number): number => input.originalTriangleIds[id]!,
              ),
            };
          },
        );
        const lineage: IAutoMovieRecoverySourceLineage =
          section.sourceLineage[contourIndex]!;
        return {
          contourIndex,
          closed: c.closed,
          publication: { ...lineage.publication },
          sourceTriangleIds: lineage.sourceTriangleIds.map(
            (id: number): number => input.originalTriangleIds[id]!,
          ),
          exactSourceTriangleIds: lineage.exactSourceTriangleIds!.map(
            (id: number): number => input.originalTriangleIds[id]!,
          ),
          points: c.pts.map(
            (
              p: (typeof c.pts)[number],
            ): IAutoMovieRecoveryOrderedContour["points"][number] => ({
              p: [...p.p],
              a: p.a,
              b: p.b,
              t: p.t,
              ...(p.sourceEdges === undefined
                ? {}
                : {
                    sourceEdges: p.sourceEdges.map(
                      (
                        e: NonNullable<typeof p.sourceEdges>[number],
                      ): NonNullable<
                        IAutoMovieRecoveryOrderedContour["points"][number]["sourceEdges"]
                      >[number] => ({ ...e, pointMm: [...e.pointMm] }),
                    ),
                  }),
            }),
          ),
          cumulativePolylineMm: cumulative,
          totalPolylineMm: segments.at(-1)?.endMm ?? 0,
          segments,
        };
      },
    );
    value.sections.push({
      coordinateMm: saved.coordinateMm,
      observationIdentity: saved.observationIdentity,
      contours,
    });
  }
  return { success: true, value };
}

/**
 * Measure a chord between two registered observation points in mm. Math.hypot
 * limits intermediate sum overflow but is not exact arithmetic; extreme finite
 * inputs can still produce Infinity, which this helper does not independently
 * refuse. No approximation or coordinate correction occurs.
 */
function distance(
  a: Readonly<AutoMovieVector3Tuple>,
  b: Readonly<AutoMovieVector3Tuple>,
): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
