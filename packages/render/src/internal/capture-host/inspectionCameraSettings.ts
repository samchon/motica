import type { IAutoMovieInspectionCamera } from "@automovie/interface";

import { createInspectionProjectionKey } from "../camera-inspection/createInspectionProjectionKey";
import { decodeRecordedInspectionCamera } from "../camera-inspection/decodeRecordedInspectionCamera";

/**
 * The settings that decide a recorded camera's picture, without the view text
 * that named it, or null when the text is not a recorded camera.
 */
export function inspectionCameraSettings(text: string): string | null {
  const decoded: ReturnType<typeof decodeRecordedInspectionCamera> =
    decodeRecordedInspectionCamera(text);
  if (!decoded.success || decoded.value === null) return null;
  const {
    projection,
    position,
    target,
    up,
    fovDeg,
    metresPerPixel,
    near,
    far,
    projectionIdentity,
  }: IAutoMovieInspectionCamera = decoded.value;
  return JSON.stringify([
    projection,
    [position.x, position.y, position.z],
    [target.x, target.y, target.z],
    [up.x, up.y, up.z],
    fovDeg,
    metresPerPixel,
    near,
    far,
    createInspectionProjectionKey(projectionIdentity),
  ]);
}
