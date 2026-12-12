import type { IAutoMovieResult, IAutoMovieDeliveryDecodeError } from "@automovie/interface";
import type { IDeliveryAudioTiming } from "./IDeliveryAudioTiming";
import type { IMp4Box } from "./mp4/IMp4Box";
import type { IMp4Edit } from "./mp4/IMp4Edit";
import type { IMp4File } from "./mp4/IMp4File";
import { readMp4Children } from "./mp4/readMp4Children";
import { readMp4Field } from "./mp4/readMp4Field";
import { readMp4File } from "./mp4/readMp4File";
import { readMp4OnlyChild } from "./mp4/readMp4OnlyChild";
import { readMp4TrackClock } from "./mp4/readMp4TrackClock";
import { readMp4TrackEdits } from "./mp4/readMp4TrackEdits";
import { readMp4TrackHandler } from "./mp4/readMp4TrackHandler";

/**
 * Reads how much of an audio track an MP4 file presents, from the container's
 * own sample table and edit list.
 *
 * An AAC decoder returns whole 1024-sample frames, so the final decoded frame
 * can run past the soundtrack. The container records where presentation ends:
 * the sample table gives the exact media end, with a shortened last sample, and
 * the edit list gives the encoder priming skipped at the start. The edit's
 * duration is stored in the coarser movie clock, so an edit ending within one
 * movie tick of the media end is that end rounded (2133.33 ms is written as
 * 2133 ms). Only an edit ending a whole movie tick or more earlier trims the
 * track. The presented duration is that end less the skipped priming.
 *
 * @param path The delivery file whose bytes are audited.
 * @param streamIndex FFmpeg's input stream index, which counts the file's
 *   tracks in order.
 * @returns The presented duration in the track's media clock, or why it is
 *   unknown.
 */
export async function readDeliveryAudioTrack(
  path: string,
  streamIndex: number,
): Promise<IAutoMovieResult<IDeliveryAudioTiming, IAutoMovieDeliveryDecodeError, null>> {
  try {
    const { movie }: IMp4File = await readMp4File(path);
    return movie === undefined
      ? unreadable(streamIndex, "The delivery has no MP4 movie box")
      : presentation(movie, streamIndex);
  } catch (error) {
    return unreadable(streamIndex, "The delivery's MP4 audio timing could not be read: " +
      (error instanceof Error ? error.message : String(error)));
  }
}

/**
 * Combines the selected track's edit list and sample table.
 */
function presentation(
  movie: Buffer,
  streamIndex: number,
): IAutoMovieResult<IDeliveryAudioTiming, IAutoMovieDeliveryDecodeError, null> {
  const root: IMp4Box = {
    type: "moov",
    start: 0,
    end: movie.length,
  };
  const movieClock: bigint = BigInt(
    readMp4TrackClock(movie, readMp4OnlyChild(movie, root, "mvhd")).timescale,
  );
  const track: IMp4Box | undefined = readMp4Children(
    movie,
    root.start,
    root.end,
  ).filter((box: IMp4Box): boolean => box.type === "trak")[streamIndex];
  if (track === undefined)
    return unreadable(streamIndex, "The audio track is not listed");
  if (readMp4TrackHandler(movie, track) !== "soun")
    return unreadable(streamIndex, "The selected track is not audio");
  const media: IMp4Box = readMp4OnlyChild(movie, track, "mdia");
  const mediaClock: bigint = BigInt(
    readMp4TrackClock(movie, readMp4OnlyChild(movie, media, "mdhd")).timescale,
  );

  const table: IMp4Box = readMp4OnlyChild(
    movie,
    readMp4OnlyChild(movie, readMp4OnlyChild(movie, media, "minf"), "stbl"),
    "stts",
  );
  const entries: number = movie.readUInt32BE(readMp4Field(table, 4, 4));
  let mediaEnd: bigint = 0n;
  for (let entry: number = 0; entry < entries; ++entry) {
    const at: number = readMp4Field(table, 8 + entry * 8, 8);
    mediaEnd +=
      BigInt(movie.readUInt32BE(at)) * BigInt(movie.readUInt32BE(at + 4));
  }

  let skipped: bigint = 0n;
  let end: bigint = mediaEnd;
  const list: IMp4Edit[] = readMp4TrackEdits(movie, track);
  if (list.length !== 0) {
    if (list.length !== 1)
      return unreadable(streamIndex, "The audio track has other than one edit");
    const edit: IMp4Edit = list[0]!;
    const segment: bigint = edit.segmentDuration;
    skipped = edit.mediaTime;
    if (
      skipped < 0n ||
      segment === 0n ||
      edit.mediaRateInteger !== 1 ||
      edit.mediaRateFraction !== 0
    )
      return unreadable(streamIndex, "The audio edit is empty, unbounded or not at unit rate");
    // The segment is quantized to the movie clock. Within one movie tick of
    // the media end it is that end rounded; only a shorter edit trims.
    if ((mediaEnd - skipped) * movieClock - segment * mediaClock >= mediaClock)
      end =
        skipped + (segment * mediaClock * 2n + movieClock) / (movieClock * 2n);
  }
  const duration: bigint = end - skipped;
  if (
    duration <= 0n ||
    duration > BigInt(Number.MAX_SAFE_INTEGER) ||
    mediaClock > BigInt(Number.MAX_SAFE_INTEGER)
  )
    return unreadable(streamIndex, "The audio track presents no safe positive duration");
  return {
    success: true,
    value: { timescale: Number(mediaClock), duration: Number(duration) },
  };
}

/** Report container timing that cannot be attributed to the selected track. */
function unreadable(streamIndex: number, reason: string): IAutoMovieResult<IDeliveryAudioTiming, IAutoMovieDeliveryDecodeError, null> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "inspection", kind: "delivery-decode", severity: "error",
      path: `streams[${streamIndex}]`, value: streamIndex,
      expected: "A selected MP4 audio track with a positive presented duration",
      reason,
      fix: "Select the intended audio stream or regenerate the delivery with complete audio timing",
    }],
  };
}
