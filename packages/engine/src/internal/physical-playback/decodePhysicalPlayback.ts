import type {
  IAutoMovieDecodePhysicalPlayback,
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalPlaybackError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEnginePhysicsCache } from "../../physics/AutoMovieEnginePhysicsCache";
import type { IPhysicalPlaybackArchiveHeader } from "./IPhysicalPlaybackArchiveHeader";
import { PHYSICAL_PLAYBACK_RECORD_BYTES } from "./PHYSICAL_PLAYBACK_RECORD_BYTES";
import { admitPhysicalPlaybackMetadata } from "./admitPhysicalPlaybackMetadata";
import { refusePhysicalPlayback } from "./refusePhysicalPlayback";

/**
 * Admit one downloaded/archive byte sequence against the current authored input
 * identity.
 */
export async function decodePhysicalPlayback(
  source: Uint8Array,
  expectedIdentity: string,
  budget: IAutoMovieDecodePhysicalPlayback.IBudget,
): Promise<IAutoMovieResult<IAutoMovieDecodePhysicalPlayback.IDecoded, IAutoMoviePhysicalPlaybackError, null>> {
  if (
    !Number.isSafeInteger(budget.maximumBytes) ||
    !Number.isSafeInteger(budget.maximumFrames) ||
    !Number.isSafeInteger(budget.maximumSegments) ||
    budget.maximumBytes <= 0 ||
    budget.maximumFrames <= 0 ||
    budget.maximumSegments <= 0 ||
    source.byteLength > budget.maximumBytes
  )
    return refusePhysicalPlayback(
      "budget", "budget", budget, "Positive safe-integer budgets covering the archive",
      "Invalid physical playback archive or allocation budget",
      "Supply byte, frame and segment limits for this archive.",
    );
  if (!/^sha256:[0-9a-f]{64}$/u.test(expectedIdentity))
    return refuse(
      "identity", "expectedIdentity", expectedIdentity,
      "Invalid physical playback archive or allocation budget",
    );
  if (source.byteLength < 40)
    return refuse("format", "bytes", source.byteLength, "Invalid physical playback archive or allocation budget");
  const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(source);
  const view: DataView = new DataView(bytes.buffer);
  if (view.getUint32(0, true) !== 0x414d5031)
    return refuse("format", "bytes", undefined, "Unknown physical playback archive format");
  const length: number = view.getUint32(4, true);
  if (length > bytes.length - 40)
    return refuse("metadata", "header", length, "Truncated physical playback metadata");
  const digest: Uint8Array = new Uint8Array(
    await crypto.subtle.digest("SHA-256", bytes.subarray(0, bytes.length - 32)),
  );
  if (
    digest.some(
      (value: number, index: number): boolean =>
        value !== bytes[bytes.length - 32 + index],
    )
  )
    return refuse("integrity", "bytes", undefined, "Damaged physical playback archive");
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(8, 8 + length)));
  } catch (error) {
    if (!(error instanceof SyntaxError || error instanceof TypeError)) throw error;
    return refuse("metadata", "header", undefined, "Malformed UTF-8 or JSON in physical playback metadata");
  }
  if (parsed === null || typeof parsed !== "object" || !("format" in parsed) || parsed.format !== 3)
    return refuse("format", "header.format", undefined, "Unsupported physical playback format");
  const archive: IPhysicalPlaybackArchiveHeader = parsed as IPhysicalPlaybackArchiveHeader;
  if (archive.protocol !== AutoMovieEnginePhysicsCache.protocol)
    return refuse("format", "header.protocol", archive.protocol, "Incompatible physical playback cache protocol");
  if (archive.identity !== expectedIdentity)
    return refuse("identity", "header.identity", archive.identity, "Incompatible or malformed physical playback metadata");
  if (
    typeof archive.end !== "number" ||
    typeof archive.rate !== "number" ||
    !Array.isArray(archive.segments) ||
    !Array.isArray(archive.held) ||
    !Array.isArray(archive.ownership) ||
    !Array.isArray(archive.contacts) ||
    !Array.isArray(archive.supportWrenches) ||
    !Array.isArray(archive.impulses) ||
    archive.recovery === null ||
    typeof archive.recovery !== "object" ||
    Array.isArray(archive.recovery)
  )
    return refuse("metadata", "header", undefined, "Incompatible or malformed physical playback metadata");
  const steps: number = Math.round(archive.end * archive.rate);
  const frames: number = steps + 1;
  if (
    !Number.isSafeInteger(archive.rate) ||
    archive.rate <= 0 ||
    archive.end <= 0 ||
    (archive.end * archive.rate !== steps && archive.end !== steps / archive.rate) ||
    !Number.isSafeInteger(frames) ||
    archive.segments.length === 0 ||
    !Number.isSafeInteger(frames * archive.segments.length)
  )
    return refuse("metadata", "header", undefined, "Incompatible or malformed physical playback metadata");
  if (frames > budget.maximumFrames || archive.segments.length > budget.maximumSegments)
    return refusePhysicalPlayback(
      "budget", frames > budget.maximumFrames ? "maximumFrames" : "maximumSegments",
      frames > budget.maximumFrames ? frames : archive.segments.length,
      "Counts within the admitted frame and segment limits",
      "Incompatible or malformed physical playback metadata",
      "Increase the allocation limit or choose a smaller archive.",
    );
  const segments: IAutoMoviePhysicalPlayback.ISegment[] = [];
  for (const record of archive.segments) {
    if (!Array.isArray(record) || record.length !== 2 ||
        typeof record[0] !== "string" || typeof record[1] !== "string")
      return refuse("metadata", "segments", record, "Malformed physical playback segment identity");
    segments.push({ body: record[0], bone: record[1] });
  }
  const header: IAutoMoviePhysicalPlayback.IHeader = { ...archive, segments };
  const offset: number = Math.ceil((8 + length) / 8) * 8;
  // Held runs lie inside one segment's frames, after its first, in segment
  // and frame order with a stored frame between any two of one segment.
  let omitted: number = 0;
  for (const [index, run] of header.held.entries()) {
    const before: (typeof header.held)[number] | undefined =
      header.held[index - 1];
    if (
      run === null || typeof run !== "object" ||
      !Number.isSafeInteger(run.segment) ||
      !Number.isSafeInteger(run.from) ||
      !Number.isSafeInteger(run.to) ||
      run.segment < 0 ||
      run.segment >= header.segments.length ||
      run.from < 0 ||
      run.to <= run.from ||
      run.to >= frames ||
      (before !== undefined &&
        (run.segment < before.segment ||
          (run.segment === before.segment && run.from <= before.to)))
    )
      return refuse("metadata", `held[${index}]`, run, "Malformed physical playback held run");
    omitted += run.to - run.from;
  }
  const count: number = frames * header.segments.length - omitted;
  if (offset + count * PHYSICAL_PLAYBACK_RECORD_BYTES + 32 !== bytes.length)
    return refuse("records", "records", count, "Truncated or oversized physical playback records");
  for (let index: number = 0; index < count; index++) {
    const cursor: number = offset + index * PHYSICAL_PLAYBACK_RECORD_BYTES;
    const norm: number = Math.hypot(
      view.getFloat64(cursor + 24, true),
      view.getFloat64(cursor + 32, true),
      view.getFloat64(cursor + 40, true),
      view.getFloat64(cursor + 48, true),
    );
    if (Math.abs(norm - 1) > 1e-5)
      return refuse("records", `records[${index}].rotation`, norm, "Invalid physical playback rotation");
  }
  let admitted: ReturnType<typeof admitPhysicalPlaybackMetadata>;
  try {
    admitted = admitPhysicalPlaybackMetadata(header);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return refuse("metadata", "header", undefined, "Malformed physical playback causal metadata");
  }
  if (!admitted.success) return admitted;
  header.recovery = Object.assign(Object.create(null), header.recovery);
  for (const state of Object.values(header.recovery))
    state.offsets = Object.assign(Object.create(null), state.offsets);
  freezeMetadata(header);
  return { success: true, value: { bytes, header, offset } };
}

function refuse(
  kind: IAutoMoviePhysicalPlaybackError["kind"],
  path: string,
  value: unknown,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalPlaybackError> {
  return refusePhysicalPlayback(
    kind, path, value, "An intact archive matching the requested performance", reason,
    "Regenerate the physical archive from the current sampled inputs.",
  );
}

function freezeMetadata(header: IAutoMoviePhysicalPlayback.IHeader): void {
  const pending: object[] = [header];
  for (let value = pending.pop(); value !== undefined; value = pending.pop()) {
    for (const child of Object.values(value))
      if (child !== null && typeof child === "object") pending.push(child);
    Object.freeze(value);
  }
}
