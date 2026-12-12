import type {
  IAutoMovieCameraClearanceSample,
  IAutoMovieConstraintError,
  IAutoMovieEvaluateCameraClearanceBox,
  IAutoMovieResult,
} from "@automovie/interface";

import { clearanceFinding } from "./clearanceFinding";
import { isFiniteClearanceBox } from "./isFiniteClearanceBox";

/**
 * Admit a sample's obstacles, refusing a repeated id or a bad box.
 */
export function admitObstacles(
  sample: IAutoMovieCameraClearanceSample,
  sampleIndex: number,
): IAutoMovieResult<Map<string, IAutoMovieEvaluateCameraClearanceBox>, IAutoMovieConstraintError, null> {
  const boxes: Map<string, IAutoMovieEvaluateCameraClearanceBox> = new Map();
  for (const [index, { node, bounds }] of sample.obstacles.entries()) {
    const path: string = `$input.samples[${sampleIndex}].obstacles[${index}]`;
    if (boxes.has(node))
      return {
        success: false,
        value: null,
        errors: [clearanceFinding("type", `${path}.node`, node,
          `${path}.node duplicates "${node}"`, "Supply each obstacle once per instant")],
      };
    if (!isFiniteClearanceBox(bounds))
      return { success: false, value: null, errors: [clearanceFinding("range", `${path}.bounds`, bounds,
        `${path}.bounds must use finite coordinates`, "Supply finite obstacle bounds at this instant")] };
    if (bounds.min.x > bounds.max.x || bounds.min.y > bounds.max.y || bounds.min.z > bounds.max.z)
      return {
        success: false,
        value: null,
        errors: [clearanceFinding("range", `${path}.bounds`, bounds,
          `${path}.bounds minimum must not exceed maximum`, "Order the bounds on each axis")],
      };
    boxes.set(node, bounds);
  }
  return { success: true, value: boxes };
}
