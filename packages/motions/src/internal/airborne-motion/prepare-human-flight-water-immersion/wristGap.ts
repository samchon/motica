import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/** Measure a fixed entry shape's lowest wrist above the hips, metres. */
export function wristGap(
  posture: IAutoMovieMotionHumanPosture,
  markers: IAutoMovieResolvedBones,
  wristHeight: number,
  filmTime: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (Object.values(posture.digits ?? {}).some((goal) => goal !== undefined))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "shape",
      value: "digit goal",
      reason: "the fixed entry shape needs direct joint angles",
      fix: "key the digits with direct angles before lining up for entry",
    }, filmTime);
  let highest: number = wristHeight;
  for (const marker of markers) {
    if (marker === undefined) continue;
    const height: number = marker.worldPosition.y;
    if (height < wristHeight)
      return refuseHumanMotion({
        kind: "reach",
        axis: "shape",
        value: height - wristHeight,
        reason: "a body marker is below the leading wrist",
        fix: "key an entry shape with a wrist below the hips, head and feet",
      }, filmTime, marker.worldPosition);
    highest = Math.max(highest, height);
  }
  return { success: true, value: highest - wristHeight };
}
