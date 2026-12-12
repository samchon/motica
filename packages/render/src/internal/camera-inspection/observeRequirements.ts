import type {
  IAutoMovieCameraInspection,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieNearClipError,
  IAutoMoviePlacedPixelsError,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
} from "@automovie/interface";
import { Mesh, Object3D, type Vector3 } from "three";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { FRAMING_FAILURES } from "./FRAMING_FAILURES";
import type { ICameraOcclusionLease } from "./ICameraOcclusionLease";
import type { IObservePlacedCameraFailure } from "./IObservePlacedCameraFailure";
import type { IPreparedCameraSubject } from "./IPreparedCameraSubject";
import type { IRow } from "./IRow";
import { PREVIEW_NEAR_CLIP_TRIANGLE_BUDGET } from "./PREVIEW_NEAR_CLIP_TRIANGLE_BUDGET";
import { PREVIEW_NEAR_SURFACE_TRIANGLE_BUDGET } from "./PREVIEW_NEAR_SURFACE_TRIANGLE_BUDGET";
import { PREVIEW_RAY_TRIANGLE_BUDGET } from "./PREVIEW_RAY_TRIANGLE_BUDGET";
import { listCameraSubjectMeshes } from "./listCameraSubjectMeshes";
import { measureCameraFrameEdge } from "./measureCameraFrameEdge";
import { measureCameraNearClip } from "./measureCameraNearClip";
import { measureCameraOcclusionPixels } from "./measureCameraOcclusionPixels";
import { observeCameraSubject } from "./observeCameraSubject";
import { observeInspectionCamera } from "./observeInspectionCamera";
import { reportFrameEdge } from "./reportFrameEdge";
import { reportNearSurface } from "./reportNearSurface";
import { reportPixels } from "./reportPixels";

/**
 * Observe active, source-owned requirements on the host's original delivery
 * camera.
 *
 * The interactive Viewer checks each painted frame under fixed triangle budgets
 * and reports a check they stop as `deferred`. Capture and delivery run every
 * camera check without a budget, and they audit authored pixel coverage with
 * the host renderer, so they leave nothing deferred. A check that cannot run on
 * the subject at all is `unsupported` in every host.
 *
 * A subject whose bounds cross a side of the frame gets an optional
 * `camera-frame-edge` check: a cut by the frame edge is often the intended
 * composition, so it is a `frame-edge-cut` warning that never blocks delivery.
 *
 * A sample with requirements also gets one frame-level `camera-near-surface`
 * check, keyed `frame`: surfaces nearer than a distance that are under no
 * required subject must not cover more than a share of the frame. Without an
 * authored `nearSurface` limit it runs at 1 m and half the frame as an optional
 * `camera-near-surface-dominates` warning; an authored limit makes it required
 * and a breach an error.
 *
 * @param props The placed sample, the requirements active at its time and the
 *   optional near-surface limit.
 * @param lease The occlusion scratch lease the caller holds, if any.
 * @returns Findings and one coverage row per check and requirement, and one
 *   near-surface row per frame.
 */
export function observeRequirements(
  props: AutoMovieRenderInspectionCamera.IObservePlacedProps,
  lease?: ICameraOcclusionLease,
): AutoMovieRenderInspectionCamera.IObservePlacedResult {
  const { sample, targets } = props;
  const findings: IAutoMovieInspectionDiagnostics.IFinding[] = [];
  const coverage: IAutoMovieInspectionDiagnostics.ICoverage[] = [];
  const distinct: Map<
    string,
    AutoMovieRenderInspectionCamera.IObservePlacedRequirement
  > = new Map(
    targets.map(
      (
        requirement: AutoMovieRenderInspectionCamera.IObservePlacedRequirement,
      ): [
        string,
        AutoMovieRenderInspectionCamera.IObservePlacedRequirement,
      ] => [requirement.path, requirement],
    ),
  );
  if (distinct.size === 0) return { findings, coverage };

  // Only the interactive preview is budgeted; capture and delivery must finish.
  const preview: boolean = sample.mode === "viewer";
  function share(budget: number): number {
    return preview
      ? Math.floor(budget / distinct.size)
      : Number.MAX_SAFE_INTEGER;
  }
  const rayTriangles: number = share(PREVIEW_RAY_TRIANGLE_BUDGET);
  const clipTriangles: number = share(PREVIEW_NEAR_CLIP_TRIANGLE_BUDGET);
  for (const requirement of distinct.values()) {
    const { path, target, targetBounds, maxOcclusionRatio } = requirement;
    const input: AutoMovieRenderInspectionCamera.IObserveProps = {
      scene: sample.scene,
      camera: sample.camera,
      target,
      ...(targetBounds === undefined ? {} : { targetBounds }),
      ...(maxOcclusionRatio === undefined ? {} : { maxOcclusionRatio }),
    };
    const raster: IAutoMovieRenderDrawScene.IPlacedSample["auditRaster"] =
      !preview && maxOcclusionRatio !== undefined
        ? sample.auditRaster
        : undefined;
    // Sparse rays update the live scene. The exact raster route instead runs
    // its renderer after the surface checks, so it can retain stock geometry.
    const prepared: IPreparedCameraSubject | undefined =
      raster === undefined ? undefined : {};
    const initial: IAutoMovieCameraInspection.IResult = observeCameraSubject(
      { ...input, triangleBudget: raster === undefined ? rayTriangles : 0 },
      prepared,
    );
    const grade: IAutoMovieCameraInspection.Framing = initial.framing;
    const framing: IRow = {
      check: "camera-framing",
      key: path,
      required: true,
    };
    const occlusion: IRow = {
      check: "camera-occlusion",
      key: path,
      required: maxOcclusionRatio !== undefined,
    };
    if (grade === "unavailable") {
      const reason: string =
        "No certified placed subject bounds for the delivery projection.";
      coverage.push({
        ...framing,
        success: false,
        type: "unsupported",
        reason,
      });
      if (occlusion.required)
        coverage.push({
          ...occlusion,
          success: false,
          type: "unsupported",
          reason,
        });
      continue;
    }
    coverage.push({ ...framing, success: true });
    if (
      grade === "outside" ||
      grade === "before-near" ||
      grade === "past-far"
    ) {
      const failure: IObservePlacedCameraFailure = FRAMING_FAILURES[grade];
      findings.push({
        check: framing.check,
        key: path,
        code: failure.code,
        paths: [path],
        category: "error",
        confidence: "confirmed",
        message: `Required subject ${path} ${failure.description}.`,
        witness: {},
      });
      if (occlusion.required)
        coverage.push({
          ...occlusion,
          success: false,
          type: "excluded",
          reason: "Framing already excludes the required subject.",
        });
      continue;
    }

    // A subject still in frame is cut open where the camera has entered it.
    const nearClip: IRow = {
      check: "camera-near-clip",
      key: path,
      required: true,
    };
    const meshes: Mesh[] | undefined =
      prepared?.meshes ??
      (target === undefined || sample.scene.overrideMaterial !== null
        ? undefined
        : listCameraSubjectMeshes(target, sample.camera));
    const clipBounds: IAutoMovieSubjectBox | undefined =
      targetBounds ?? prepared?.bounds;
    // Both passes read the same placed mesh before any other observation.
    // Custom vertex readers ignore this cache and retain their read order.
    let placedVertices: Map<number, Vector3> | undefined;
    const shareVertices: Parameters<typeof measureCameraNearClip>[1] =
      grade === "crosses-side" && meshes?.length === 1
        ? (): Map<number, Vector3> => (placedVertices ??= new Map())
        : undefined;
    const clip: IAutoMovieResult<AutoMovieRenderInspectionCamera.INearClipClear | AutoMovieRenderInspectionCamera.INearClipClipped, IAutoMovieNearClipError, null> =
      measureCameraNearClip(
        {
          camera: sample.camera,
          meshes,
          ...(clipBounds === undefined ? {} : { bounds: clipBounds }),
          triangleBudget: clipTriangles,
        },
        shareVertices,
      );
    const clipError = clip.success ? undefined : clip.errors[0]!;
    const clipped = clip.value;
    coverage.push(clipError === undefined
      ? { ...nearClip, success: true }
      : {
          ...nearClip,
          success: false,
          type: clipError.cause === "over-budget" ? "deferred" : "unsupported",
          reason: clipError.reason,
        },
    );
    if (clip.success && clipped?.type === "clipped") {
      findings.push({
        check: nearClip.check,
        key: path,
        code: "camera-subject-clipped-near",
        paths: [path],
        category: "error",
        confidence: clipped.opaque ? "confirmed" : "candidate",
        message: `The delivery near plane cuts ${clipped.depth.toFixed(3)} m into required subject ${path}.`,
        witness: {
          point: clipped.cut,
          rank: clipped.depth,
          measurements: [
            { name: "near-plane-intrusion", value: clipped.depth, unit: "metres" },
            {
              name: "near-clip-triangles",
              value: clipped.triangles,
              unit: "triangles",
            },
          ],
        },
      });
    }

    // A frame side may cut a subject still in frame; the surface work shares
    // the near clip's triangle allowance, so one budget bounds both checks.
    const edge: IRow = {
      check: "camera-frame-edge",
      key: path,
      required: false,
    };
    if (grade === "possible") coverage.push({ ...edge, success: true });
    else {
      const edgeBounds: IAutoMovieSubjectBox | undefined =
        targetBounds ??
        (clip.success && clipped?.type === "clear" && clipped.triangles === 0
          ? prepared?.bounds
          : undefined);
      coverage.push(
        reportFrameEdge(
          findings,
          edge,
          measureCameraFrameEdge(
            {
              camera: sample.camera,
              meshes,
              ...(edgeBounds === undefined ? {} : { bounds: edgeBounds }),
              triangleBudget:
                clip.success
                  ? clipTriangles - (clipped?.triangles ?? 0)
                  : clip.errors[0]!.cause === "over-budget" ? 0 : clipTriangles,
            },
            shareVertices,
          ),
        ),
      );
    }
    if (
      maxOcclusionRatio !== undefined &&
      (maxOcclusionRatio < 0 || maxOcclusionRatio > 1)
    ) {
      coverage.push({
        ...occlusion,
        success: false,
        type: "unsupported",
        reason: "The authored maximum occlusion ratio must be in [0, 1].",
      });
      continue;
    }

    // An authored ratio needs exact pixels, which only a host renderer gives.
    let audit: string =
      "Matched pixel coverage needs the capture or delivery host's renderer audit.";
    if (
      raster !== undefined &&
      target !== undefined &&
      maxOcclusionRatio !== undefined
    ) {
      const attempt: IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> =
        measureCameraOcclusionPixels(
          {
            ...raster,
            scene: sample.scene,
            camera: sample.camera,
            target,
            width: sample.width,
            height: sample.height,
          },
          lease,
        );
      if (attempt.success && attempt.value !== null) {
        coverage.push({ ...occlusion, success: true });
        reportPixels(findings, path, attempt.value, maxOcclusionRatio, grade);
        continue;
      }
      if (!attempt.success) audit = attempt.errors[0]!.reason;
    }

    const observation: IAutoMovieCameraInspection.IOcclusion =
      raster === undefined
        ? initial.occlusion
        : observeInspectionCamera({
            ...input,
            triangleBudget: rayTriangles,
          }).occlusion;
    if (
      observation.status === "witnesses" &&
      observation.samples.blocked > 0 &&
      observation.samples.clear === 0
    ) {
      const { blocked, clear, blocker } = observation.samples;
      findings.push({
        check: occlusion.check,
        key: path,
        code: "camera-subject-occluded",
        paths: [path],
        category: "error",
        confidence: "candidate",
        message: `Opaque geometry interrupts the sampled delivery rays to required subject ${path}.`,
        witness: {
          ...(blocker === undefined ? {} : { point: blocker }),
          rank: blocked,
          measurements: [
            { name: "blocked-rays", value: blocked, unit: "rays" },
            { name: "clear-rays", value: clear, unit: "rays" },
          ],
        },
      });
    }

    // A required ratio waits for a renderer or was refused by the audit; an
    // optional sparse check fails in unbudgeted hosts only on unsupported geometry.
    coverage.push(
      occlusion.required
        ? {
            ...occlusion,
            success: false,
            type: raster === undefined ? "deferred" : "unsupported",
            reason: audit,
          }
        : observation.status === "witnesses"
          ? { ...occlusion, success: true }
          : {
              ...occlusion,
              success: false,
              type: preview ? "deferred" : "unsupported",
              reason: "No sparse delivery ray reached the subject's surface.",
            },
    );
  }

  // The frame itself: a near surface that is no required subject may own it.
  coverage.push(
    reportNearSurface(findings, {
      sample,
      subjects: [...distinct.values()].flatMap(
        (
          requirement: AutoMovieRenderInspectionCamera.IObservePlacedRequirement,
        ): Object3D[] =>
          requirement.target === undefined ? [] : [requirement.target],
      ),
      authored: props.nearSurface,
      triangleBudget: preview
        ? PREVIEW_NEAR_SURFACE_TRIANGLE_BUDGET
        : Number.MAX_SAFE_INTEGER,
    }),
  );
  return { findings, coverage };
}
