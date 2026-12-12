import type { IAutoMovieInspectionTrail } from "@automovie/interface";

import { readTime } from "../capture-clock/readTime";
import type { ICaptureRecordFields as IFields } from "../capture-journal/ICaptureRecordFields";
import { isCaptureFileName } from "../capture-journal/isCaptureFileName";
import type { IStoredStill } from "./IStoredStill";
import { isSha256Digest } from "./isSha256Digest";
import { readCaptureMotionTrails } from "./readCaptureMotionTrails";

/**
 * Read the persisted still fields that both consumers trust.
 */
export function readStill<T extends IFields>(row: T): (T & IStoredStill) | null {
  if (
    row.success !== true ||
    !isCaptureFileName(row.file) ||
    !isSha256Digest(row.fileSha256)
  )
    return null;
  const still: T & IStoredStill = row as T & IStoredStill;
  if (row.motionTrails === undefined) return still;
  const motionTrails: readonly IAutoMovieInspectionTrail[] | null =
    readCaptureMotionTrails(row.motionTrails, readTime);
  if (motionTrails === null) return null;
  return motionTrails === row.motionTrails ? still : { ...still, motionTrails };
}
