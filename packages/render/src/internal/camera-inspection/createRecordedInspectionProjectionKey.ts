import { createInspectionProjectionKey } from "./createInspectionProjectionKey";
import { decodeRecordedInspectionCamera } from "./decodeRecordedInspectionCamera";

/**
 * Key the projection identity in a stored camera.
 *
 * Return null if the text or its projection identity is missing or unreadable.
 */
export function createRecordedInspectionProjectionKey(camera: string | null): string | null {
  if (camera === null) return null;
  const decoded: ReturnType<typeof decodeRecordedInspectionCamera> =
    decodeRecordedInspectionCamera(camera);
  return decoded.success && decoded.value !== null
    ? createInspectionProjectionKey(decoded.value.projectionIdentity)
    : null;
}
