import * as fs from "node:fs/promises";

import type { IDeliveryProfileFinding } from "../delivery/IDeliveryProfileFinding";
import type { IMp4Box } from "../delivery/mp4/IMp4Box";
import type { IMp4File } from "../delivery/mp4/IMp4File";
import { readMp4Children } from "../delivery/mp4/readMp4Children";
import { readMp4Field } from "../delivery/mp4/readMp4Field";
import { readMp4File } from "../delivery/mp4/readMp4File";
import { readMp4OnlyChild } from "../delivery/mp4/readMp4OnlyChild";
import { readMp4TrackHandler } from "../delivery/mp4/readMp4TrackHandler";
import { hashBytes } from "../file/hashBytes";
import { formatCount } from "../text/formatCount";

/**
 * Check that a transparent render's `.mov` holds the drawn frame files
 * themselves: one video sample per frame, each sample's bytes hashing to its
 * frame file's SHA-256, and no audio track.
 *
 * The samples are located through the video track's sample table (ISO/IEC
 * 14496-12, 8.7): `stsz` gives each size, `stsc` how many samples each chunk
 * holds, and `stco` or `co64` where each chunk starts, samples lying back to
 * back within a chunk. Each sample is read from the file and hashed with
 * SHA-256, then compared with the hash of the frame file at the same index.
 * ://www.iso.org/standard/85596.html
 *
 * It returns the findings in the profile-finding form the render report keeps,
 * empty when the file conforms: `track` for an audio track, `sampleCount` for a
 * count other than the frames', `sample[<i>].sha256` for the first sample whose
 * bytes differ, or `probe` when the boxes cannot be read.
 * @see https://www.iso.org/standard/85596.html
 */
export async function auditAlphaSamples(
  props: IAuditAlphaSamplesProps,
): Promise<IDeliveryProfileFinding[]> {
  let samples: ISampleLocation[];
  let audio: boolean;
  try {
    const file: IMp4File = await readMp4File(props.path);
    if (file.movie === undefined) throw new Error("missing moov box");
    const movie: Buffer = file.movie;
    const tracks: IMp4Box[] = readMp4Children(movie, 0, movie.length).filter(
      (box: IMp4Box): boolean => box.type === "trak",
    );
    audio = tracks.some(
      (track: IMp4Box): boolean => readMp4TrackHandler(movie, track) === "soun",
    );
    const videos: IMp4Box[] = tracks.filter(
      (track: IMp4Box): boolean => readMp4TrackHandler(movie, track) === "vide",
    );
    if (videos.length !== 1)
      throw new Error(`${videos.length} video tracks where one is required`);
    samples = sampleTable(movie, videos[0]!);
  } catch (error) {
    return [
      {
        media: "video",
        field: "probe",
        expected: "a readable sample table",
        observed: error instanceof Error ? error.message : String(error),
      },
    ];
  }

  const findings: IDeliveryProfileFinding[] = [];
  if (audio)
    findings.push({
      media: "audio",
      field: "track",
      expected: "absent",
      observed: "present",
    });
  const frameCount: number =
    props.digests !== undefined
      ? props.digests.length
      : (props.frames?.length ?? 0);
  if (samples.length !== frameCount) {
    findings.push({
      media: "video",
      field: "sampleCount",
      expected: String(frameCount),
      observed: String(samples.length),
    });
    return findings;
  }

  // Each sample against its frame digest or frame file, stopping at the first difference.
  let maxSize: number = 0;
  for (const sample of samples)
    if (sample.size > maxSize) maxSize = sample.size;
  const bytes: Buffer = Buffer.allocUnsafe(maxSize);
  const handle: fs.FileHandle = await fs.open(props.path, "r");
  try {
    for (const [index, sample] of samples.entries()) {
      let observed: string;
      let expected: string;
      if (props.digests !== undefined) {
        const { bytesRead }: fs.FileReadResult<Buffer> = await handle.read(
          bytes,
          0,
          sample.size,
          sample.offset,
        );
        observed = hashBytes(bytes.subarray(0, bytesRead));
        expected = props.digests[index]!;
      } else {
        const [{ bytesRead }, frameBytes]: [
          fs.FileReadResult<Buffer>,
          Buffer,
        ] = await Promise.all([
          handle.read(bytes, 0, sample.size, sample.offset),
          fs.readFile(props.frames![index]!),
        ]);
        observed = hashBytes(bytes.subarray(0, bytesRead));
        expected = hashBytes(frameBytes);
      }
      if (observed !== expected) {
        findings.push({
          media: "video",
          field: `sample[${index}].sha256`,
          expected,
          observed,
        });
        break;
      }
    }
  } finally {
    await handle.close();
  }
  return findings;
}

/**
 * Every sample's file offset and size from a track's `stsz`, `stsc` and `stco`
 * or `co64`.
 */
function sampleTable(movie: Buffer, track: IMp4Box): ISampleLocation[] {
  const table: IMp4Box = readMp4OnlyChild(
    movie,
    readMp4OnlyChild(movie, readMp4OnlyChild(movie, track, "mdia"), "minf"),
    "stbl",
  );

  // Sizes: one shared size, or one per sample.
  const stsz: IMp4Box = readMp4OnlyChild(movie, table, "stsz");
  const shared: number = movie.readUInt32BE(readMp4Field(stsz, 4, 4));
  const count: number = movie.readUInt32BE(readMp4Field(stsz, 8, 4));
  const sizes: number[] = Array.from(
    { length: count },
    (_: unknown, index: number): number =>
      shared !== 0
        ? shared
        : movie.readUInt32BE(readMp4Field(stsz, 12 + index * 4, 4)),
  );

  // Chunk offsets, 32- or 64-bit.
  const stco: IMp4Box | undefined = readMp4OnlyChild(
    movie,
    table,
    "stco",
    true,
  );
  const co64: IMp4Box | undefined = readMp4OnlyChild(
    movie,
    table,
    "co64",
    true,
  );
  const chunks: number[] = [];
  if (stco !== undefined) {
    const entries: number = movie.readUInt32BE(readMp4Field(stco, 4, 4));
    for (let index: number = 0; index < entries; index++)
      chunks.push(movie.readUInt32BE(readMp4Field(stco, 8 + index * 4, 4)));
  } else if (co64 !== undefined) {
    const entries: number = movie.readUInt32BE(readMp4Field(co64, 4, 4));
    for (let index: number = 0; index < entries; index++)
      chunks.push(
        Number(movie.readBigUInt64BE(readMp4Field(co64, 8 + index * 8, 8))),
      );
  } else throw new Error("missing stco or co64 box");

  // Samples per chunk: each `stsc` run applies from its first chunk (1-based)
  // until the next run's.
  const stsc: IMp4Box = readMp4OnlyChild(movie, table, "stsc");
  const runs: number = movie.readUInt32BE(readMp4Field(stsc, 4, 4));
  const firsts: number[] = [];
  const perChunk: number[] = [];
  for (let index: number = 0; index < runs; index++) {
    firsts.push(movie.readUInt32BE(readMp4Field(stsc, 8 + index * 12, 4)));
    perChunk.push(movie.readUInt32BE(readMp4Field(stsc, 12 + index * 12, 4)));
  }
  const samples: ISampleLocation[] = [];
  let run: number = 0;
  for (const [chunk, start] of chunks.entries()) {
    while (run + 1 < runs && firsts[run + 1]! <= chunk + 1) run++;
    let offset: number = start;
    for (
      let k: number = 0;
      k < (perChunk[run] ?? 0) && samples.length < count;
      k++
    ) {
      const size: number = sizes[samples.length]!;
      samples.push({ offset, size });
      offset += size;
    }
  }
  if (samples.length !== count)
    throw new Error(
      `the sample table places ${samples.length} of ${formatCount(count, "sample")}`,
    );
  return samples;
}

interface IAuditAlphaSamplesProps {
  /**
   * The wrapped `.mov` file.
   */
  path: string;

  /**
   * The drawn frame files, in frame order (when frames were written to disk).
   */
  frames?: readonly string[];

  /**
   * Expected SHA-256 hex digests of each wrapped PNG sample, in frame order
   * (when frames were streamed directly over `image2pipe`).
   */
  digests?: readonly string[];
}

interface ISampleLocation {
  /**
   * Byte offset of the sample in the file.
   */
  offset: number;

  /**
   * Sample size in bytes.
   */
  size: number;
}
