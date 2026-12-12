import type {
  IAutoMovieDeliveryContentAudit,
  IAutoMovieCaptureClockError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineCaptureRecord } from "../../render/AutoMovieEngineCaptureRecord";
import type { ICaptureRecordFields as IFields } from "../capture-journal/ICaptureRecordFields";
import { isCount } from "../capture-journal/isCount";
import { readCaptureRecordFields as fieldsOf } from "../capture-journal/readCaptureRecordFields";
import { isRatio } from "../film-shared/isRatio";
import { isRawSha256 } from "../picture-encoding/isRawSha256";

/**
 * Read an available decoder clock once and keep the exact native ticks.
 */
export function readRetainedVideoClock(
  video: unknown,
): AutoMovieEngineCaptureRecord.IRetainedVideoClock {
  const presentation: IFields | null = fieldsOf(fieldsOf(video)?.presentation);
  if (presentation === null || presentation.success !== true)
    return unusable("missing", "$input.video.presentation", presentation);
  const { fileSha256, streamIndex, timeBase, frames }: IFields = presentation;
  if (
    !isRawSha256(fileSha256) ||
    !isCount(streamIndex) ||
    !isRatio(timeBase) ||
    !Array.isArray(frames)
  )
    return unusable("missing", "$input.video.presentation", presentation);

  const times: Map<number, IAutoMovieDeliveryContentAudit.ITimestamp> =
    new Map();
  for (const [index, frame] of frames.entries()) {
    const point: IFields | null = fieldsOf(frame);
    if (
      point === null ||
      !isCount(point.frame) ||
      typeof point.ticks !== "number" ||
      !Number.isSafeInteger(point.ticks) ||
      times.has(point.frame)
    )
      return unusable("invalid-frame", `$input.video.presentation.frames[${index}]`, frame);
    times.set(point.frame, { ticks: point.ticks, timeBase });
  }
  return { success: true, value: { type: "exact", fileSha256, streamIndex, times } };

  function unusable(
    reason: AutoMovieEngineCaptureRecord.IUnusableClock["reason"],
    path: string,
    value: unknown,
  ): IAutoMovieResult.IFailure<AutoMovieEngineCaptureRecord.IUnusableClock, IAutoMovieCaptureClockError> {
    return {
      success: false,
      value: { type: "unusable", reason },
      errors: [{
        domain: "inspection",
        kind: "capture-record",
        type: "clock",
        severity: "error",
        path,
        value,
        expected: "Exact presentation ticks and distinct native frame indices for the decoded stream",
        reason: reason === "missing" ? "The retained video has no usable presentation clock." : "The retained clock has an invalid or repeated frame.",
        fix: "Retain the decoder's native frame indices and exact presentation timestamps from the same stream.",
      }],
    };
  }
}
