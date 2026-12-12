import type { AutoMovieEngineCaptureRecord } from "@automovie/engine";
import type {
  IAutoMovieCapturePlanRequest,
  IAutoMovieDeliveryContentAudit,
} from "@automovie/interface";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import type { AutoMovieCliCaptureTypes } from "../../capture/AutoMovieCliCaptureTypes";
import { hashBytes } from "../file/hashBytes";
import { parseJsonFile } from "../file/parseJsonFile";
import { loadProductionDependency } from "../production/imports/loadProductionDependency";

/** Read a recorded capture using its retained documents. */
export async function readCaptureRetainedFrames(
  props: AutoMovieCliCaptureTypes.IReadRetainedFramesProps,
): Promise<AutoMovieCliCaptureTypes.IRetainedFrames> {
  const {
    AutoMovieEngineCaptureRecord,
  }: typeof import("@automovie/engine") = await import("@automovie/engine");
  const {
    fromFrame,
    endFrame,
    source,
  }: AutoMovieCliCaptureTypes.IReadRetainedFramesProps = props;
  const limit: number = props.limit ?? 32;
  if (fromFrame < 0 || endFrame <= fromFrame || limit < 1 || limit > 256)
    throw new Error(
      "Retained capture needs a nonempty native frame range and a limit from 1 through 256.",
    );
  if (source.type === "drawn") {
    if (source.projectionKey.length === 0)
      throw new Error(
        "A retained drawn capture needs an exact projection key.",
      );
  } else if (source.streamIndex < 0)
    throw new Error(
      "A retained video capture needs a nonnegative stream index.",
    );
  const recordFile: string = path.resolve(props.root, props.record);
  const recordBytes: Buffer = await fs.readFile(recordFile);
  if (hashBytes(recordBytes) !== props.recordSha256)
    throw new Error(
      `Capture record ${recordFile} does not match its expected SHA-256.`,
    );
  const value: unknown = parseJsonFile(
    recordBytes.toString("utf8"),
    recordFile,
  );
  const stored: AutoMovieEngineCaptureRecord.IRetainedFrames | null =
    AutoMovieEngineCaptureRecord.retainedFrames(value);
  if (stored === null || stored.subject !== props.subject)
    throw new Error(
      `Capture record ${recordFile} does not describe the complete subject ${props.subject}.`,
    );

  const checkedClock: ReadonlyMap<
    number,
    IAutoMovieDeliveryContentAudit.ITimestamp
  > | null =
    source.type === "video" ? videoClock(stored.source, source) : null;
  if (source.type === "drawn" && stored.source.type !== "drawn")
    throw new Error(
      "A decoded file capture cannot qualify as a drawn camera projection.",
    );
  const render: AutoMovieCliCaptureTypes.IRetainedRender | null =
    source.type === "drawn"
      ? (props.render ??
        loadProductionDependency<AutoMovieCliCaptureTypes.IRetainedRender>(
          props.root,
          "@automovie/render",
        ))
      : null;
  const cameras: AutoMovieCliCaptureTypes.IRetainedProjectionKeys | null =
    render?.AutoMovieRenderInspectionCamera ?? null;
  const inspection: string =
    render === null ? "" : recordedInspection(render, value, recordFile);
  const stop: number = fromFrame + Math.min(limit, endFrame - fromFrame);
  const byFrame: Map<number, AutoMovieEngineCaptureRecord.IRetainedStill[]> =
    new Map();
  for (const row of stored.stills) {
    const index: number | null = row.time.frame;
    if (
      index === null ||
      index < fromFrame ||
      index >= stop ||
      row.view !== props.view ||
      row.pass !== props.pass
    )
      continue;
    if (
      source.type === "drawn" &&
      (cameras === null ||
        cameras.recordedProjectionKey(row.camera) !== source.projectionKey)
    )
      continue;
    const rows: AutoMovieEngineCaptureRecord.IRetainedStill[] =
      byFrame.get(index) ?? [];
    rows.push(row);
    byFrame.set(index, rows);
  }
  const frames: AutoMovieCliCaptureTypes.RetainedFrame[] = [];
  const directory: string = path.dirname(recordFile);
  for (let frame: number = fromFrame; frame < stop; ++frame)
    frames.push(
      await readPicture(
        directory,
        frame,
        byFrame.get(frame) ?? [],
        checkedClock,
        inspection,
      ),
    );
  return {
    requested: endFrame - fromFrame,
    truncated: stop < endFrame,
    frames,
  };
}

function videoClock(
  stored: AutoMovieEngineCaptureRecord.IRetainedSource,
  source: AutoMovieCliCaptureTypes.IVideoSource,
): ReadonlyMap<number, IAutoMovieDeliveryContentAudit.ITimestamp> {
  const clock: AutoMovieEngineCaptureRecord.IRetainedVideoClock | undefined =
    stored.type === "video" ? stored.clock : undefined;
  const retained = clock?.value;
  if (retained?.type === "unusable" && retained.reason === "invalid-frame")
    throw new Error(
      "The retained decoder clock contains an invalid or duplicate native frame.",
    );
  if (
    retained?.type !== "exact" ||
    retained.fileSha256 !== source.fileSha256 ||
    retained.streamIndex !== source.streamIndex
  )
    throw new Error(
      "The retained record has no exact decoder clock for the expected file and stream.",
    );
  return retained.times;
}

/**
 * Report the inspection that changed the still's pixels. Delivery-mode and
 * decoded frames return empty text.
 */
function recordedInspection(
  render: AutoMovieCliCaptureTypes.IRetainedRender,
  value: unknown,
  recordFile: string,
): string {
  const pairs: unknown =
    value !== null && typeof value === "object"
      ? (value as Readonly<Record<string, unknown>>).request
      : undefined;
  if (
    !Array.isArray(pairs) ||
    !pairs.every(
      (pair: unknown): boolean =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        typeof pair[0] === "string" &&
        typeof pair[1] === "string",
    )
  )
    throw new Error(
      `Capture record ${recordFile} does not record the request that drew its stills.`,
    );
  const request: IAutoMovieCapturePlanRequest =
    render.AutoMovieRenderCapture.parsePlanRequest(
      new URLSearchParams(pairs as string[][]),
    );
  return new URLSearchParams(
    render.AutoMovieRenderInspectionRequest.formatRequest(
      request.inspection,
    ).filter(([key]: [string, string]): boolean => key !== "shade"),
  ).toString();
}

async function readPicture(
  directory: string,
  frame: number,
  rows: readonly AutoMovieEngineCaptureRecord.IRetainedStill[],
  clock: ReadonlyMap<number, IAutoMovieDeliveryContentAudit.ITimestamp> | null,
  inspection: string,
): Promise<AutoMovieCliCaptureTypes.RetainedFrame> {
  function unavailable(
    reason: string,
  ): AutoMovieCliCaptureTypes.IUnavailableFrame {
    return {
      success: false,
      value: { frame, picture: null },
      errors: [{
        domain: "inspection",
        kind: "retained-frame",
        severity: "error",
        path: `frames[${frame}]`,
        value: frame,
        expected: "One checked PNG at the requested frame address",
        reason,
        fix: "Select the recorded view, pass and source or capture this frame again",
      }],
    };
  }
  if (rows.length !== 1)
    return unavailable(
      rows.length === 0
        ? "No still matched the view, pass and source."
        : "More than one still matched the requested frame.",
    );
  const presentation: IAutoMovieDeliveryContentAudit.ITimestamp | undefined =
    clock?.get(frame);
  if (clock !== null && presentation === undefined)
    return unavailable("The selected frame has no exact decoder timestamp.");
  const row: AutoMovieEngineCaptureRecord.IRetainedStill = rows[0]!;
  if (
    row.file === null ||
    !/^[^/\\:]+\.png$/u.test(row.file) ||
    row.fileSha256 === undefined
  )
    return unavailable(
      "The still does not have a local PNG name and byte digest.",
    );
  const file: string = path.join(directory, row.file);
  let bytes: Buffer;
  try {
    bytes = await fs.readFile(file);
  } catch (error) {
    // Only the file system's own refusal, which names its code, leaves the
    // frame unverified; any other error propagates.
    if (error instanceof Error && "code" in error)
      return unavailable(
        `The stored PNG could not be read (${String(error.code)}).`,
      );
    throw error;
  }
  if (hashBytes(bytes) !== row.fileSha256)
    return unavailable("The stored PNG does not match its byte digest.");
  return {
    success: true,
    value: {
      frame,
      picture: {
        file,
        fileSha256: row.fileSha256,
        bytes,
        inspection,
        ...(presentation === undefined ? {} : { presentation }),
      },
    },
  };
}
