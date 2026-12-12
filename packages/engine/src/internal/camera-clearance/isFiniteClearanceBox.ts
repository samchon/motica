import type { IAutoMovieEvaluateCameraClearanceBox, IAutoMovieVector3 } from "@automovie/interface";

/** Whether the derived point has representable camera-clearance coordinates. */
export function isFiniteClearancePoint(point: IAutoMovieVector3): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z);
}

/** Whether both corners of a camera-clearance box are representable. */
export function isFiniteClearanceBox(box: IAutoMovieEvaluateCameraClearanceBox): boolean {
  return isFiniteClearancePoint(box.min) && isFiniteClearancePoint(box.max);
}
