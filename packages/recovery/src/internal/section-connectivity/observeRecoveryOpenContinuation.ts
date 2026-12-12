import type {
  AutoMovieVector3Tuple,
  IAutoMovieCubicBezierCurve64,
  IAutoMovieMeshCriticalVertex,
  IAutoMovieMeshPlaneContour,
  IAutoMoviePlaneFrame,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryIndexedMesh,
  IAutoMovieRecoveryInput,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoveryOpenContinuation,
  IAutoMovieRecoveryOpenContinuationRow,
  IAutoMovieRecoveryOpenSlabGraph,
  IAutoMovieRecoveryScalarIndex,
  IAutoMovieResult,
} from "@automovie/interface";

import { createRecoveryPlaneFrame } from "../mesh-measurement/createRecoveryPlaneFrame";
import {
  findRecoveryCriticalVertices,
} from "../mesh-measurement/findRecoveryCriticalVertices";
import { prepareCutExact } from "../mesh-observations/prepareCutExact";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { createRecoveryScalarIndex } from "../scalar-intervals/createRecoveryScalarIndex";
import { prepareRecoveryOpenSlabGraph } from "./prepareRecoveryOpenSlabGraph";

/** Measures adjacent open-arc transport at the saved stations. */
export function observeRecoveryOpenContinuation(
  input: IAutoMovieRecoveryInput,
  bundle: IAutoMovieRecoveryMeshSections,
  progress?: (completed: number, total: number) => void,
): IAutoMovieResult<IAutoMovieRecoveryOpenContinuation, IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryOpenContinuation | null> {
  if (
    bundle.reports.length !== bundle.loft.sections.length ||
    bundle.loft.sections.length < 2
  )
    return refuseRecoveryAdmission("$input.bundle.reports", { reports: bundle.reports.length, sections: bundle.loft.sections.length },
      "At least two saved stations with one report per section.", "Aligned saved section observations are required",
      "Load section coefficients and observations from the same saved artifact.");
  const policy: IAutoMovieRecoveryMeshSections["policy"] = bundle.policy;
  for (const key of ["axis", "reference"] as const)
    if (policy[key].some((value: number, index: number): boolean => value !== input[key][index]))
      return refusePolicy(key);
  for (const key of ["stepMm", "toleranceMm", "chordToleranceMm", "maxSections", "maxSpans", "exactCoordinateAliases", "sourceOrientationSign", "cornerDegrees"] as const)
    if (policy[key] !== input[key]) return refusePolicy(key);
  function refusePolicy(key: "axis" | "reference" | "stepMm" | "toleranceMm" | "chordToleranceMm" | "maxSections" | "maxSpans" | "exactCoordinateAliases" | "sourceOrientationSign" | "cornerDegrees"): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(`$input.bundle.policy.${key}`, { saved: policy[key], requested: input[key] },
      "The registration and fitting value recorded in the section bundle.", "Saved fitting and station policy must remain unchanged",
      "Resume with the original policy or acquire a new section bundle.");
  }
  const vertices: IAutoMovieRecoveryInput["verticesMm"] = input.verticesMm;
  const aliases: Map<string, number> = new Map();
  const canon: Int32Array = Int32Array.from(
    vertices.map((p: Readonly<AutoMovieVector3Tuple>, i: number): number => {
      if (!input.exactCoordinateAliases) return i;
      // Finite coordinates print as JSON would, -0 as 0, so exact aliases are unchanged.
      const key: string = `${p[0]},${p[1]},${p[2]}`;
      if (!aliases.has(key)) aliases.set(key, i);
      return aliases.get(key)!;
    }),
  );
  const mesh: IAutoMovieRecoveryIndexedMesh = {
    vertices,
    triangles: input.triangles,
    canon,
  };
  const registered: ReturnType<typeof createRecoveryPlaneFrame> = createRecoveryPlaneFrame(
    [0, 0, 0],
    input.axis,
    input.reference,
    "$input.axis",
  );
  if (!registered.success) return registered;
  const frame: IAutoMoviePlaneFrame = registered.value;
  const heights: number[] = vertices.map(
    (p: Readonly<AutoMovieVector3Tuple>): number =>
      p[0] * frame.n[0] + p[1] * frame.n[1] + p[2] * frame.n[2],
  );
  const index: IAutoMovieRecoveryScalarIndex.ICreateResult = createRecoveryScalarIndex(
    mesh.triangles,
    heights,
  );
  const slice: (
    plane: IAutoMoviePlaneFrame,
    level: number,
    candidates?: readonly number[],
    select?: (triangle: number) => boolean,
  ) => IAutoMovieMeshPlaneContour[] = prepareCutExact(mesh, heights);
  const open: ReturnType<typeof prepareRecoveryOpenSlabGraph> = prepareRecoveryOpenSlabGraph({
    vertices,
    triangles: mesh.triangles,
    canon,
    heights,
  });
  if (!open.success) return open;
  const edgeFaces: Map<string, Set<number>> = new Map(),
    vertexFaces: Map<number, Set<number>> = new Map();
  function edgeKey(a: number, b: number): string {
    return a < b ? `${a},${b}` : `${b},${a}`;
  }
  mesh.triangles.forEach(
    (
      triangle: IAutoMovieRecoveryInput["triangles"][number],
      ti: number,
    ): void => {
      for (let k: number = 0; k < 3; k++) {
        const a: number = canon[triangle[k]!]!,
          b: number = canon[triangle[(k + 1) % 3]!]!;
        const key: string = edgeKey(a, b);
        if (!edgeFaces.has(key)) edgeFaces.set(key, new Set());
        edgeFaces.get(key)!.add(ti);
        if (!vertexFaces.has(a)) vertexFaces.set(a, new Set());
        vertexFaces.get(a)!.add(ti);
      }
    },
  );
  const events: IAutoMovieMeshCriticalVertex[] = findRecoveryCriticalVertices(
    mesh,
    frame.n,
    heights,
  );
  const output: IAutoMovieRecoveryOpenContinuation = {
    criticalPolicy: "boundary-regular-path-v1",
    intervals: [],
    orientations: [],
    diagnostics: [
      "Unresolved open-observation groups include components with no open boundary arcs; closed-section surfaces are generated independently. These counts are not a count of remaining whole-model holes.",
    ],
    resolutionMm: input.chordToleranceMm,
    maxVerticesPerRun: 2_000_000,
  };
  let previous: IAutoMovieRecoveryOpenContinuationRow | undefined,
    eventCursor: number = 0;
  for (let i: number = 0; i < bundle.loft.sections.length; i++) {
    const level: number = bundle.loft.sections[i]!.coordinateMm;
    if (
      bundle.reports[i]!.coordinateMm !== level ||
      (i > 0 && level <= bundle.loft.sections[i - 1]!.coordinateMm)
    )
      return retain(refuseRecoveryAdmission(`$input.bundle.reports[${i}].coordinateMm`,
        { report: bundle.reports[i]!.coordinateMm, station: level, prior: bundle.loft.sections[i - 1]?.coordinateMm },
        "Matching reports and strictly increasing coordinates in millimetres.", "Increasing aligned saved stations required",
        "Load the reports in the original ascending section order."));
    const plane: IAutoMoviePlaneFrame = {
      ...frame,
      origin: [frame.n[0] * level, frame.n[1] * level, frame.n[2] * level],
    };
    const contours: IAutoMovieMeshPlaneContour[] = slice(
      plane,
      level,
      index.cut(level),
    );
    const saved: Map<string, number> = new Map(
      bundle.reports[i]!.open.map(
        (
          fit: (typeof bundle.reports)[number]["open"][number],
          j: number,
        ): [string, number] => [fit.curve.name, j],
      ),
    );
    const row: IAutoMovieRecoveryOpenContinuationRow = {
      arcs: [],
      ordinals: [],
      missing: [],
      defects: [],
    };
    const signs: (1 | -1 | null)[] = bundle.reports[i]!.open.map(
      (): null => null,
    );
    const found: Set<number> = new Set();
    for (let ci: number = 0; ci < contours.length; ci++) {
      const contour: (typeof contours)[number] = contours[ci]!;
      const pointFaces: Set<number>[] = contour.pts.map(
        (p: (typeof contour.pts)[number]): Set<number> =>
          p.a === p.b
            ? (vertexFaces.get(p.a) ?? new Set())
            : (edgeFaces.get(edgeKey(p.a, p.b)) ?? new Set()),
      );
      const support: Set<number> = new Set();
      for (const faces of pointFaces)
        for (const face of faces) support.add(face);
      const ordinal: number | undefined = saved.get(
        `section.${level}.contour.${ci}`,
      );
      if (contour.closed || contour.pts.length < 2 || ordinal === undefined) {
        row.defects.push(support);
        continue;
      }
      const curve: IAutoMovieCubicBezierCurve64 =
        bundle.reports[i]!.open[ordinal]!.curve;
      if (curve.spans.length === 0)
        return retain(refuseRecoveryAdmission(`$input.bundle.reports[${i}].open[${ordinal}].curve.spans`, 0,
          "A saved open curve with at least one cubic span.", "The saved open curve has no endpoint geometry",
          "Restore the original saved cubic coefficients before observing continuation."));
      const first: Readonly<AutoMovieVector3Tuple> = curve.spans[0]![0],
        last: Readonly<AutoMovieVector3Tuple> = curve.spans.at(-1)![3];
      if (
        !first.every(
          (x: number, k: number): boolean => x === contour.pts[0]!.p[k],
        ) ||
        !last.every(
          (x: number, k: number): boolean => x === contour.pts.at(-1)!.p[k],
        )
      ) {
        row.defects.push(support);
        continue;
      }
      found.add(ordinal);
      row.ordinals.push(ordinal);
      row.arcs.push({
        faces: support,
        ends: [
          { a: contour.pts[0]!.a, b: contour.pts[0]!.b },
          { a: contour.pts.at(-1)!.a, b: contour.pts.at(-1)!.b },
        ],
      });
      for (
        let k: number = 1;
        k < contour.pts.length && signs[ordinal] === null;
        k++
      ) {
        const ti: number | undefined = [...pointFaces[k - 1]!].find(
          (face: number): boolean => pointFaces[k]!.has(face),
        );
        if (ti === undefined) continue;
        const triangle: IAutoMovieRecoveryInput["triangles"][number] =
          mesh.triangles[ti]!;
        const a: Readonly<AutoMovieVector3Tuple> = vertices[triangle[0]]!,
          b: Readonly<AutoMovieVector3Tuple> = vertices[triangle[1]]!,
          c: Readonly<AutoMovieVector3Tuple> = vertices[triangle[2]]!;
        const u: number[] = b.map((x: number, j: number): number => x - a[j]!),
          v: number[] = c.map((x: number, j: number): number => x - a[j]!);
        const n: number[] = [
          u[1]! * v[2]! - u[2]! * v[1]!,
          u[2]! * v[0]! - u[0]! * v[2]!,
          u[0]! * v[1]! - u[1]! * v[0]!,
        ];
        const t: number[] = [
          frame.n[1] * n[2]! - frame.n[2] * n[1]!,
          frame.n[2] * n[0]! - frame.n[0] * n[2]!,
          frame.n[0] * n[1]! - frame.n[1] * n[0]!,
        ];
        const sense: number =
          contour.pts[k]!.p.reduce(
            (sum: number, x: number, j: number): number =>
              sum + (x - contour.pts[k - 1]!.p[j]!) * t[j]!,
            0,
          ) * input.sourceOrientationSign;
        // Only a resolved side, positive or negative, orients the arc.
        if (sense > 0) signs[ordinal] = 1;
        else if (sense < 0) signs[ordinal] = -1;
      }
    }
    for (let j: number = 0; j < bundle.reports[i]!.open.length; j++)
      if (!found.has(j)) row.missing.push(j);
    output.orientations.push(signs);
    if (previous) {
      const beforeMm: number = bundle.loft.sections[i - 1]!.coordinateMm;
      const defects: Set<number>[] = [...previous.defects, ...row.defects];
      while (
        eventCursor < events.length &&
        events[eventCursor]!.level < beforeMm
      )
        eventCursor++;
      for (
        let j: number = eventCursor;
        j < events.length && events[j]!.level <= level;
        j++
      )
        defects.push(vertexFaces.get(events[j]!.vertex) ?? new Set());
      const observed: ReturnType<(typeof open)["value"]> = open.value({
        beforeMm,
        afterMm: level,
        before: previous.arcs,
        after: row.arcs,
        defects,
        candidates: index.slab(beforeMm, level),
      });
      if (!observed.success) return retain(observed);
      const slab: IAutoMovieRecoveryOpenSlabGraph.IResult = observed.value;
      const interval: IAutoMovieRecoveryOpenContinuation["intervals"][number] =
        {
          beforeSection: i - 1,
          afterSection: i,
          pairs: slab.pairs.map(
            (
              pair: IAutoMovieRecoveryOpenSlabGraph.IResult["pairs"][number],
            ): IAutoMovieRecoveryOpenSlabGraph.IResult["pairs"][number] => ({
              before: previous!.ordinals[pair.before]!,
              after: row.ordinals[pair.after]!,
              reverseAfter: pair.reverseAfter,
            }),
          ),
          unresolved: slab.unresolved.map(
            (
              group: IAutoMovieRecoveryOpenSlabGraph.IResult["unresolved"][number],
            ): IAutoMovieRecoveryOpenSlabGraph.IResult["unresolved"][number] => ({
              before: group.before.map(
                (j: number): number => previous!.ordinals[j]!,
              ),
              after: group.after.map((j: number): number => row.ordinals[j]!),
              reason: group.reason,
            }),
          ),
        };
      if (previous.missing.length || row.missing.length)
        interval.unresolved.push({
          before: previous.missing,
          after: row.missing,
          reason:
            "Saved open coefficients have no identical endpoint-bound source observation",
        });
      output.intervals.push(interval);
      for (const diagnostic of slab.diagnostics ?? [])
        output.diagnostics.push(diagnostic);
    }
    previous = row;
    if (i % 64 === 0 || i + 1 === bundle.loft.sections.length)
      progress?.(i + 1, bundle.loft.sections.length);
  }
  return { success: true, value: output };

  function retain(
    refusal: IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission>,
  ): IAutoMovieResult.IFailure<IAutoMovieRecoveryOpenContinuation | null, IAutoMovieRecoveryError.IAdmission> {
    return { ...refusal, value: output.orientations.length === 0 ? null : output };
  }
}
