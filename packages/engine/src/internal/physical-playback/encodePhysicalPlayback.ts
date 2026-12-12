import type {
  IAutoMoviePhysicalPlayback,
  IAutoMoviePhysicalPlaybackError,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicsCache,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEnginePhysicsCache } from "../../physics/AutoMovieEnginePhysicsCache";
import type { IPhysicalPlaybackArchiveHeader } from "./IPhysicalPlaybackArchiveHeader";
import { PHYSICAL_PLAYBACK_RECORD_BYTES } from "./PHYSICAL_PLAYBACK_RECORD_BYTES";
import { refusePhysicalPlayback } from "./refusePhysicalPlayback";

/**
 * Pack a complete cache once on a build machine; checkpoints remain with the
 * producer.
 *
 * Records are segment-major. A frame whose record repeats the previous
 * frame's bit for bit, as a settled body's held pose does, is not stored: the
 * header's `held` runs name it, and the reader reads the run's first record.
 */
export async function encodePhysicalPlayback(
  cache: IAutoMoviePhysicsCache,
  maximumBytes: number,
): Promise<IAutoMovieResult<Uint8Array<ArrayBuffer>, IAutoMoviePhysicalPlaybackError, null>> {
  if (cache.protocol !== AutoMovieEnginePhysicsCache.protocol)
    return refusePhysicalPlayback(
      "format", "cache.protocol", cache.protocol, AutoMovieEnginePhysicsCache.protocol,
      "Incompatible physical cache protocol", "Recompute the performance before writing the archive.",
    );
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes <= 0)
    return refusePhysicalPlayback(
      "budget", "maximumBytes", maximumBytes, "A positive safe integer",
      "Invalid physical playback export byte budget", "Set the maximum archive size in bytes.",
    );
  const frames: number = Math.round(cache.end * cache.rate) + 1;
  if (
    !Number.isSafeInteger(cache.rate) ||
    cache.rate <= 0 ||
    !Number.isSafeInteger(frames) ||
    frames < 2 ||
    (cache.end * cache.rate !== frames - 1 &&
      cache.end !== (frames - 1) / cache.rate) ||
    cache.frames.length !== frames
  )
    return refusePhysicalPlayback(
      "records", "cache.frames", cache.frames.length, "A complete cache covering the declared clock",
      "Cannot export incomplete physical performance", "Compute the full performance before exporting.",
    );
  const segments: IAutoMoviePhysicalPlayback.ISegment[] = Object.entries(
    cache.frames[0]!.bodies,
  ).flatMap(
    ([body, bones]): IAutoMoviePhysicalPlayback.ISegment[] =>
      Object.keys(bones).map((bone: string): IAutoMoviePhysicalPlayback.ISegment => ({ body, bone })),
  );
  if (!segments.length)
    return refusePhysicalPlayback(
      "records", "cache.frames", 0, "At least one cached body and bone",
      "Physical playback needs at least one segment", "Include at least one physical body before exporting.",
    );
  const records: readonly ((frame: number) => number[])[] = segments.map(
    ({ body, bone }: IAutoMoviePhysicalPlayback.ISegment) =>
      (frame: number): number[] => {
        const bodies: IAutoMoviePhysicsCache["frames"][number]["bodies"] =
          cache.frames[frame]!.bodies;
        const bones: typeof bodies[string] | undefined = Object.hasOwn(bodies, body)
          ? bodies[body]
          : undefined;
        if (!bones || !Object.hasOwn(bones, bone))
          throw new Error(`Incomplete physical frame: ${body}/${bone}`);
        return values(bones[bone]!);
      },
  );
  // Whether the frame's record is stored: the first, or one that differs
  // from the frame before.
  const held: IAutoMoviePhysicalPlayback.IHeld[] = [];
  let stored: number = 0;
  for (const [segment, record] of records.entries()) {
    ++stored; // Every segment begins with a stored record.
    let previous: number[] = record(0);
    admitRecord(previous);
    for (let frame: number = 1; frame < frames; frame++) {
      const current: number[] = record(frame);
      const repeated: boolean = same(current, previous);
      previous = current;
      if (!repeated) {
        admitRecord(current);
        stored++;
        continue;
      }
      const last: IAutoMoviePhysicalPlayback.IHeld | undefined = held.at(-1);
      if (last?.segment === segment && last.to === frame - 1) last.to = frame;
      else held.push({ segment, from: frame - 1, to: frame });
    }
  }
  const header: IPhysicalPlaybackArchiveHeader = {
    format: 3,
    protocol: AutoMovieEnginePhysicsCache.protocol,
    identity: cache.identity,
    end: cache.end,
    rate: cache.rate,
    segments: segments.map(({ body, bone }): string[] => [body, bone]),
    contacts: cache.contacts,
    recovery: cache.recovery,
    ownership: cache.ownership,
    supportWrenches: cache.supportWrenches,
    impulses: cache.impulses,
    held,
  };
  let overflow: string | undefined;
  const serialized: string = JSON.stringify(header, (key: string, value: unknown): unknown => {
    if (typeof value === "number" && Math.abs(value) === Infinity) overflow ??= key;
    return value;
  });
  if (overflow !== undefined)
    return refusePhysicalPlayback(
      "metadata", "metadata", overflow, "Measures representable in the archive header",
      "Overflowed physical playback metadata", "Recompute with inputs that keep the measured quantities representable.",
    );
  const metadata: Uint8Array = new TextEncoder().encode(serialized);
  const offset: number = Math.ceil((8 + metadata.length) / 8) * 8;
  const length: number = offset + stored * PHYSICAL_PLAYBACK_RECORD_BYTES + 32;
  if (length > maximumBytes || metadata.length > 0xffffffff)
    return refusePhysicalPlayback(
      "budget", "maximumBytes", length, `An archive of at most ${maximumBytes} bytes with a 32-bit header length`,
      "Physical playback export byte budget exceeded", "Increase the archive budget or reduce the performance size.",
    );
  const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(length);
  const view: DataView = new DataView(bytes.buffer);
  view.setUint32(0, 0x414d5031, true);
  view.setUint32(4, metadata.length, true);
  bytes.set(metadata, 8);
  let cursor: number = offset;
  let run: number = 0;
  for (let segment: number = 0; segment < segments.length; segment++)
    for (let frame: number = 0; frame < frames; frame++) {
      const next: IAutoMoviePhysicalPlayback.IHeld | undefined = held[run];
      if (next?.segment === segment && next.from + 1 === frame) {
        frame = next.to;
        ++run;
        continue;
      }
      for (const value of records[segment]!(frame)) {
        view.setFloat64(cursor, value, true);
        cursor += 8;
      }
    }
  bytes.set(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        bytes.subarray(0, bytes.length - 32),
      ),
    ),
    bytes.length - 32,
  );
  return { success: true, value: bytes };
}

/**
 * A record's 13 Float64 fields in stored order.
 */
function values(state: IAutoMoviePhysicalSegmentState): number[] {
  return [
    state.position.x,
    state.position.y,
    state.position.z,
    state.rotation.x,
    state.rotation.y,
    state.rotation.z,
    state.rotation.w,
    state.velocity.x,
    state.velocity.y,
    state.velocity.z,
    state.angularVelocity.x,
    state.angularVelocity.y,
    state.angularVelocity.z,
  ];
}

/** Refuse records whose values cannot represent a physical pose. */
function admitRecord(record: readonly number[]): void {
  // An overflowed state is the simulation's own arithmetic failure.
  if (record.some((value: number): boolean => Math.abs(value) === Infinity))
    throw new Error("Overflowed physical playback segment record");
  if (Math.abs(Math.hypot(record[3]!, record[4]!, record[5]!, record[6]!) - 1) > 1e-5)
    throw new Error("Invalid physical playback rotation");
}

/**
 * Whether two records carry the same bits; a signed zero differs from zero,
 * so a held record decodes to the bits it was given.
 */
function same(a: readonly number[], b: readonly number[]): boolean {
  return a.every((value: number, index: number): boolean =>
    Object.is(value, b[index]),
  );
}
