import { AutoMovieEnginePlanarArea } from "@automovie/engine";
import type {
  AutoMovieRecoveryBudgetCallback,
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieContourLoft64,
  IAutoMoviePolylineFit,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryMeshSections,
  IAutoMovieRecoverySectionObservation,
  IAutoMovieRecoverySourceLineage,
  IAutoMovieResult,
} from "@automovie/interface";

import { projectRecoveryPlanePoint } from "../mesh-measurement/projectRecoveryPlanePoint";
import { fitRecoveryBezierPolyline } from "../polyline-fitting/fitRecoveryBezierPolyline";
import { collectRecoveryContourFaceSupport } from "./collectRecoveryContourFaceSupport";

/** Observe every contour on one fixed registered millimetre plane. */
export function observeRecoverySection(
  input: IAutoMovieRecoverySectionObservation.IInput,
): IAutoMovieResult<IAutoMovieRecoverySectionObservation.IResult, IAutoMovieRecoveryError.IInterruption, null> {
  let interrupted: AutoMovieRecoveryBudgetCallback.ICheckpointStatus;
  const {
    coordinateMm,
    plane,
    contours,
    faceEdges,
    vertexFaces,
    orientation,
    policy,
  }: typeof input = input;
  let observations: number = 0,
    spans: number = 0;
  function edgeKey(a: number, b: number): string {
    return a < b ? `${a},${b}` : `${b},${a}`;
  }
  const loops: IAutoMovieContourLoft64.ISection["loops"][number][] = [];
  const section: IAutoMovieContourLoft64.ISection = { coordinateMm, loops };
  const report: IAutoMovieRecoveryMeshSections["reports"][number] = {
    coordinateMm,
    fits: [],
    open: [],
    isolatedContactsMm: [],
    diagnostics: [],
  };
  const supports: Set<number>[] = [];
  const faces: Set<number>[] = [],
    defects: Set<number>[] = [];
  for (let ci: number = 0; ci < contours.length; ci++) {
    if (interrupted?.success === false) return interrupted;
    const contour: (typeof contours)[number] = contours[ci]!;
    const faceSupport: Set<number> = collectRecoveryContourFaceSupport(
      contour.pts,
      vertexFaces,
      faceEdges,
      edgeKey,
    );
    let publication: IAutoMovieRecoverySourceLineage["publication"] | undefined;

    /**
     * Current optional callback record; this alias makes no historical
     * parameter claim.
     */
    type Accepted = Parameters<NonNullable<typeof input.onAcceptedFit>>[0];
    const accepted: Accepted["spans"] | undefined =
      input.onAcceptedFit === undefined ? undefined : [];
    let acceptedFit: Accepted | undefined;
    let reversed: boolean = false;
    try {
      const points: AutoMovieVector3Tuple[] = contour.pts.map(
        (p: (typeof contour.pts)[number]): AutoMovieVector3Tuple => [...p.p],
      );
      if (points.length < (contour.closed ? 3 : 2)) {
        report.diagnostics.push(
          "Degenerate contour or isolated contact retained as unsupported",
        );
        for (const point of points) report.isolatedContactsMm.push(point);
        defects.push(faceSupport);
        continue;
      }
      let winding: 1 | -1 = 1;
      if (contour.closed) {
        winding = orientation(plane, contour) < 0 ? -1 : 1;
        // Fit closed curves in a common point order while retaining the source material side.
        const area: number = AutoMovieEnginePlanarArea.measureTuples(
          points.map((point: AutoMovieVector3Tuple): AutoMovieVector2Tuple =>
            projectRecoveryPlanePoint(plane, point),
          ),
        );
        if (area < 0) {
          points.reverse();
          reversed = true;
        }
      }
      const corners: number[] = [];
      for (
        let i: number = contour.closed ? 0 : 1;
        i < points.length - (contour.closed ? 0 : 1);
        i++
      ) {
        const a: Readonly<AutoMovieVector3Tuple> =
            points[(i + points.length - 1) % points.length]!,
          b: Readonly<AutoMovieVector3Tuple> = points[i]!,
          c: Readonly<AutoMovieVector3Tuple> = points[(i + 1) % points.length]!;
        const u: number[] = b.map((x: number, k: number): number => x - a[k]!),
          v: number[] = c.map((x: number, k: number): number => x - b[k]!);
        const cosine: number =
          u.reduce(
            (s: number, x: number, k: number): number => s + x * v[k]!,
            0,
          ) /
          (Math.hypot(...u) * Math.hypot(...v));
        if (
          (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI >=
          policy.cornerDegrees
        )
          corners.push(i);
      }
      const fitted: ReturnType<typeof fitRecoveryBezierPolyline> = fitRecoveryBezierPolyline(
        {
          name: `${input.name ?? "section"}.${coordinateMm}.contour.${ci}`,
          pointsMm: points,
          closed: contour.closed,
          corners,
          toleranceMm: policy.toleranceMm,
          maxSpans: policy.maxSpans,
          parameterization: "chord",
        },
        input.onAcceptedFit === undefined
          ? undefined
          : (
              span: number,
              first: number,
              last: number,
              parameters: readonly number[],
            ): void => {
              accepted!.push({
                span,
                first,
                last,
                parameters: [...parameters],
              });
            },
      );
      if (!fitted.success) {
        const findings: IAutoMovieRecoveryError[] = fitted.errors.map((finding): IAutoMovieRecoveryError.IAdmission => ({
          ...finding,
          path: finding.path.replace(/^\$input/, `$input.contours[${ci}]`),
        }));
        (report.findings ??= []).push(...findings);
        if (fitted.value !== null) (report.partial ??= []).push(fitted.value);
        const diagnostic: string = findings.map(({ reason }) => reason).join("; ");
        if (input.onSourceLineage) publication = { success: false, type: "failed", diagnostic };
        defects.push(faceSupport);
        report.diagnostics.push(`Contour ${ci} unresolved: ${diagnostic}`);
        continue;
      }
      const fit: IAutoMoviePolylineFit = fitted.value;
      if (accepted !== undefined)
        acceptedFit = { contourIndex: ci, reversed, spans: accepted };
      observations += points.length;
      spans += fit.curve.spans.length;
      if (contour.closed) {
        if (input.onSourceLineage)
          publication = {
            success: true,
            type: "closed",
            loopIndex: section.loops.length,
            curveName: fit.curve.name,
          };
        loops.push({
          curve: fit.curve,
          winding,
        });
        const { curve: _curve, ...quality }: IAutoMoviePolylineFit = fit;
        report.fits.push(quality);
        supports.push(
          new Set(
            contour.pts.flatMap((p: (typeof contour.pts)[number]): number[] => [
              p.a,
              p.b,
            ]),
          ),
        );
        faces.push(faceSupport);
      } else {
        if (input.onSourceLineage)
          publication = {
            success: true,
            type: "open",
            reportIndex: report.open.length,
            curveName: fit.curve.name,
          };
        report.open.push(fit);
        defects.push(faceSupport);
        report.diagnostics.push(
          "Open source contour: no surface bridge or cap is authorized for its slab component",
        );
      }
      if (!fit.toleranceMet)
        report.diagnostics.push(
          `Fitting tolerance unresolved for ${fit.curve.name}`,
        );
    } catch (failure: unknown) {
      if (input.onSourceLineage)
        publication = {
          success: false,
          type: "failed",
          diagnostic:
            failure instanceof Error ? failure.message : String(failure),
        };
      defects.push(faceSupport);
      report.diagnostics.push(
        `Contour ${ci} unresolved: ${failure instanceof Error ? failure.message : String(failure)}`,
      );
    } finally {
      interrupted = input.onSourceLineage?.({
        coordinateMm,
        contourIndex: ci,
        sourceTriangleIds: [...faceSupport],
        ...(contour.exactSourceTriangleIds === undefined
          ? {}
          : { exactSourceTriangleIds: [...contour.exactSourceTriangleIds] }),
        publication: publication ?? { success: false, type: "degenerate" },
      });
      if (interrupted?.success !== false && acceptedFit !== undefined)
        input.onAcceptedFit?.(acceptedFit);
    }
  }
  if (interrupted?.success === false) return interrupted;
  return { success: true, value: { section, report, supports, faces, defects, observations, spans } };
}
