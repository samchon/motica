import { AutoMovieEngineProductionValidation } from "@automovie/engine";
import type {
  IAutoMovieCameraInspection,
  IAutoMovieInspectionDiagnostics,
} from "@automovie/interface";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";

/**
 * Report an exact pixel count that breaks the authored limit or finds no
 * subject.
 */
export function reportPixels(
  findings: IAutoMovieInspectionDiagnostics.IFinding[],
  path: string,
  attempt: AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels,
  maxOcclusionRatio: number,
  grade: IAutoMovieCameraInspection.Framing,
): void {
  const result: IAutoMovieCameraInspection.IOcclusion =
    AutoMovieEngineProductionValidation.classifyAutoMovieCameraInspection({
      framing: grade,
      pixels: attempt.pixels,
      maxOcclusionRatio,
    }).occlusion;
  if (result.status !== "above-limit" && result.status !== "no-target-pixels")
    return;
  const empty: boolean = result.status === "no-target-pixels";
  findings.push({
    check: "camera-occlusion",
    key: path,
    code: empty ? "camera-subject-no-pixels" : "camera-subject-occluded",
    paths: [path],
    category: "error",
    confidence: "confirmed",
    message: empty
      ? `Required subject ${path} covers no pixels in the isolated delivery image.`
      : `Required subject ${path} exceeds its maximum delivery pixel occlusion.`,
    witness: {
      rank: result.status === "above-limit" ? result.ratio : 0,
      measurements: [
        {
          name: "isolated-target-pixels",
          value: attempt.pixels.isolated,
          unit: "pixels",
        },
        {
          name: "visible-target-pixels",
          value: attempt.pixels.visible,
          unit: "pixels",
        },
        { name: "camera-audit-passes", value: attempt.passes, unit: "passes" },
        ...(result.status === "above-limit"
          ? [
              {
                name: "occlusion-ratio",
                value: result.ratio,
                limit: maxOcclusionRatio,
                unit: "fraction",
              },
            ]
          : []),
      ],
    },
  });
}
