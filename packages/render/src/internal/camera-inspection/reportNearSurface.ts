import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieNearSurfaceError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { DEFAULT_NEAR_SURFACE } from "./DEFAULT_NEAR_SURFACE";
import type { IReportNearSurfaceProps } from "./IReportNearSurfaceProps";
import type { IRow } from "./IRow";
import { measureInspectionNearSurface } from "./measureInspectionNearSurface";

/**
 * Measure the frame's near non-subject surfaces, push a finding when they cover
 * more than the limit, and return the check's coverage row.
 *
 * An authored limit makes the row required and a breach an error; the default
 * limit leaves the row optional and a breach a warning. An authored limit
 * outside its domain, or a scene whose materials an override hides, leaves the
 * row unsupported; a budget stop leaves it deferred. Meshes the measure had to
 * skip inside the distance leave the row unsupported, naming them, and make a
 * breach the measured surfaces still show a candidate.
 */
export function reportNearSurface(
  findings: IAutoMovieInspectionDiagnostics.IFinding[],
  props: IReportNearSurfaceProps,
): IAutoMovieInspectionDiagnostics.ICoverage {
  const {
    sample,
    subjects,
    authored,
    triangleBudget,
  }: IReportNearSurfaceProps = props;
  const limit: AutoMovieRenderInspectionCamera.INearSurfaceLimit =
    authored ?? DEFAULT_NEAR_SURFACE;
  const row: IRow = {
    check: "camera-near-surface",
    key: "frame",
    required: authored !== undefined,
  };
  if (limit.distance <= 0 || limit.maxCoverage < 0 || limit.maxCoverage > 1)
    return {
      ...row,
      success: false,
      type: "unsupported",
      reason:
        "The authored near-surface distance must be positive and its maximum coverage in [0, 1].",
    };
  if (sample.scene.overrideMaterial !== null)
    return {
      ...row,
      success: false,
      type: "unsupported",
      reason: "An override material hides which surfaces draw opaque.",
    };
  const measured: IAutoMovieResult<AutoMovieRenderInspectionCamera.INearSurface, IAutoMovieNearSurfaceError, null> =
    measureInspectionNearSurface({
      scene: sample.scene,
      camera: sample.camera,
      subjects,
      distance: limit.distance,
      triangleBudget,
    });
  if (!measured.success)
    return {
      ...row,
      success: false,
      type: "deferred",
      reason: measured.errors[0]!.reason,
    };
  const {
    fraction,
    nodes,
    rays,
    skipped,
  }: AutoMovieRenderInspectionCamera.INearSurface = measured.value!;
  if (fraction > limit.maxCoverage && nodes.length !== 0)
    findings.push({
      check: row.check,
      key: row.key,
      code: "camera-near-surface-dominates",
      paths: nodes.map(
        (node: AutoMovieRenderInspectionCamera.INearSurfaceNode): string =>
          node.path,
      ),
      category: authored === undefined ? "warning" : "error",
      confidence: skipped.length === 0 ? "confirmed" : "candidate",
      message: `Surfaces nearer than ${limit.distance} m that are no required subject cover ${(fraction * 100).toFixed(1)}% of the delivery frame, most of it ${nodes[0]!.path}.`,
      witness: {
        point: nodes[0]!.point,
        rank: fraction,
        measurements: [
          {
            name: "near-surface-coverage",
            value: fraction,
            limit: limit.maxCoverage,
            unit: "fraction",
          },
          {
            name: "near-surface-distance",
            value: limit.distance,
            unit: "metres",
          },
          { name: "near-surface-rays", value: rays, unit: "rays" },
        ],
      },
    });
  // A mesh the CPU cannot read may cover the frame or hide a counted surface
  // behind a subject, so the measured fraction does not settle the check.
  return skipped.length === 0
    ? { ...row, success: true }
    : {
        ...row,
        success: false,
        type: "unsupported",
        reason: `Instanced, batched or GPU-displaced meshes inside ${limit.distance} m cannot be read on the CPU: ${skipped.join(", ")}.`,
      };
}
