import type {
  IAutoMovieCompilePerformShotCameras,
  IAutoMovieConstraintError,
  IAutoMovieProductionFrameRate,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareProductionFrameRate } from "../production-clock/prepareProductionFrameRate";

/**
 * The exact delivery rate, or undefined when no `fps` is stated.
 */
export function deliveryFrameRate(
  format: IAutoMovieCompilePerformShotCameras.IProps["frameFormat"],
): IAutoMovieResult<IAutoMovieProductionFrameRate | undefined, IAutoMovieConstraintError, null> {
  if (format?.fps === undefined) return { success: true, value: undefined };
  return prepareProductionFrameRate({
    fps: format.fps,
    frameRate: format.frameRate,
  }, "$input.frameFormat");
}
