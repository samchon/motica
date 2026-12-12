import type {
  IAutoMoviePerformanceMode,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refusePhysicalSimulation } from "./refusePhysicalSimulation";

/**
 * Resolve an explicit scene policy and optional body override without
 * content-name defaults.
 */
export function resolvePhysicalPerformanceMode(
  scene: IAutoMoviePerformanceMode,
  body?: IAutoMoviePerformanceMode,
): IAutoMovieResult<IAutoMoviePerformanceMode, IAutoMoviePhysicalSimulationError, null> {
  const selected: IAutoMoviePerformanceMode = body ?? scene;
  if (
    selected.kind === "exaggerated" &&
    (selected.impulse <= 0 ||
      selected.compliance <= 0 ||
      selected.gravity < 0 ||
      !selected.reason.trim())
  )
    return refusePhysicalSimulation({
      kind: "settings",
      path: body === undefined ? "$input.scene" : "$input.body",
      value: selected,
      expected: "positive impulse and compliance factors, nonnegative gravity, and a reason",
      reason: "The exaggerated performance policy is outside the admitted range.",
      fix: "Set the exaggerated factors within their ranges and state the physical reason.",
    });
  return { success: true, value: structuredClone(selected) };
}
