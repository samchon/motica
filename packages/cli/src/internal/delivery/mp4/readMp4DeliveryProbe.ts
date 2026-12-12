import type {
  IAutoMovieProductionAacDescription,
  IAutoMovieProductionAudioProbe,
  IAutoMovieProductionVideoProbe,
  IAutoMovieProductionVideoProfile,
} from "@automovie/interface";

import type { IAutoMovieCliDeliveryProbe } from "../../../delivery/IAutoMovieCliDeliveryProbe";
import type { IMp4Box } from "./IMp4Box";
import type { IMp4Edit } from "./IMp4Edit";
import type { IMp4File } from "./IMp4File";
import { readMp4AacDescription } from "./readMp4AacDescription";
import { readMp4Children } from "./readMp4Children";
import { readMp4Field } from "./readMp4Field";
import { readMp4OnlyChild } from "./readMp4OnlyChild";
import { readMp4SampleTiming } from "./readMp4SampleTiming";
import { readMp4TrackClock } from "./readMp4TrackClock";
import { readMp4TrackEdits } from "./readMp4TrackEdits";
import { readMp4TrackHandler } from "./readMp4TrackHandler";

/**
 * Read the picture and sound facts a delivery profile is checked against from
 * an MP4 file's own boxes, as ISO/IEC 14496-12 and 14496-14 lay them out.
 *
 * The video probe comes from the one `vide` track: `ftyp` brands; the `avc1`
 * sample entry's coded raster with its `pasp` and `nclx` `colr` children; the
 * track header's 16.16 display raster and matrix; the movie, track and media
 * clocks and the edit list; and the sample timing from `stts` and `ctts`. A
 * sample table with more than one sample duration is reported with duration 0,
 * which the profile refuses as not constant. Composition times are decode times
 * plus the `ctts` offsets, and the first and last are their minimum and
 * maximum. `color.resolved` is `srgb` only when the `nclx` code points equal
 * `srgb`, the sRGB identity the caller passes from `render`, so the probe and
 * the profile read one definition.
 *
 * The audio probe comes from the one `soun` track, or is `null` when the file
 * has none: the sample entry's channel count and rate, for an `mp4a` entry the
 * `esds` AudioSpecificConfig's object type, rate and channel configuration, the
 * clocks and the edit list, with the priming samples taken as a single edit's
 * media time. Another sample entry is reported by its type with a zero
 * AudioSpecificConfig, which the profile refuses.
 *
 * @param file The file's `ftyp` and `moov` payloads; only these headers are
 *   read.
 * @param srgb The H.273 code points that spell sRGB
 *   (`AutoMovieRenderMp4SrgbColour`).
 * @returns The video facts, and the audio facts or `null`.
 * @throws Naming the box, when the file has no movie box, no video track, a
 *   second track of one kind, a video track that is not `avc1` or a malformed
 *   or truncated box.
 * @see https://www.iso.org/standard/85596.html
 * @see https://www.iso.org/standard/79110.html
 */
export function readMp4DeliveryProbe(
  { fileType, movie }: IMp4File,
  srgb: Readonly<IAutoMovieProductionVideoProfile["color"]>,
): IAutoMovieCliDeliveryProbe {
  if (movie === undefined) throw new Error("the file has no moov box");
  const root: IMp4Box = {
    type: "moov",
    start: 0,
    end: movie.length,
  };
  const movieTimescale: number = readMp4TrackClock(
    movie,
    readMp4OnlyChild(movie, root, "mvhd"),
  ).timescale;
  const tracks: IMp4Box[] = readMp4Children(movie, 0, movie.length).filter(
    (box: IMp4Box): boolean => box.type === "trak",
  );
  const video: IMp4Box[] = byHandler(movie, tracks, "vide");
  const audio: IMp4Box[] = byHandler(movie, tracks, "soun");
  if (video.length !== 1)
    throw new Error(`the file has ${video.length} video tracks, not one`);
  if (audio.length > 1)
    throw new Error(`the file has ${audio.length} audio tracks, not one`);
  return {
    video: readVideo(movie, video[0]!, movieTimescale, fileType, srgb),
    audio:
      audio[0] === undefined
        ? null
        : readAudio(movie, audio[0], movieTimescale),
  };
}

/**
 * The clocks and edit list every track shares.
 */
interface ITrackClock {
  /**
   * Track presentation duration in movie ticks (`tkhd`).
   */
  movieDuration: number;

  /**
   * Media ticks per second (`mdhd`).
   */
  mediaTimescale: number;

  /**
   * Encoded duration in media ticks (`mdhd`).
   */
  mediaDuration: number;

  /**
   * The track's edits.
   */
  edits: IAutoMovieProductionVideoProbe["presentation"]["edits"];

  /**
   * The `stbl` box.
   */
  table: IMp4Box;

  /**
   * The first sample entry in `stsd`.
   */
  entry: IMp4Box;
}

/**
 * Read a track's header, media header, edit list and sample description.
 */
function trackClock(movie: Buffer, track: IMp4Box): ITrackClock {
  const media: IMp4Box = readMp4OnlyChild(movie, track, "mdia");
  const mediaHeader: ITrackClockMediaHeader = readMp4TrackClock(
    movie,
    readMp4OnlyChild(movie, media, "mdhd"),
  );
  const table: IMp4Box = readMp4OnlyChild(
    movie,
    readMp4OnlyChild(movie, media, "minf"),
    "stbl",
  );
  const description: IMp4Box = readMp4OnlyChild(movie, table, "stsd");

  // `stsd` is a full box with an entry count before its sample entries.
  const entry: IMp4Box | undefined = readMp4Children(
    movie,
    readMp4Field(description, 8, 0),
    description.end,
  )[0];
  if (entry === undefined) throw new Error("the stsd box has no sample entry");
  return {
    movieDuration: safe(
      readMp4TrackClock(movie, readMp4OnlyChild(movie, track, "tkhd")).duration,
    ),
    mediaTimescale: mediaHeader.timescale,
    mediaDuration: safe(mediaHeader.duration),
    edits: readMp4TrackEdits(movie, track).map(
      (
        edit: IMp4Edit,
      ): IAutoMovieProductionVideoProbe["presentation"]["edits"][number] => ({
        segmentDuration: safe(edit.segmentDuration),
        mediaTime: safe(edit.mediaTime),
        mediaRateInteger: edit.mediaRateInteger,
        mediaRateFraction: edit.mediaRateFraction,
      }),
    ),
    table,
    entry,
  };
}

/**
 * Read the video probe from the one video track.
 */
function readVideo(
  movie: Buffer,
  track: IMp4Box,
  movieTimescale: number,
  fileType: Buffer | undefined,
  srgb: Readonly<IAutoMovieProductionVideoProfile["color"]>,
): IAutoMovieProductionVideoProbe {
  const timing: ITrackClock = trackClock(movie, track);
  const entry: IMp4Box = timing.entry;
  if (entry.type !== "avc1")
    throw new Error(`the video sample entry is ${entry.type}, not avc1`);

  // VisualSampleEntry: 8 bytes of SampleEntry, 16 of reserved and
  // pre-defined fields, then the 16-bit coded width and height; its child
  // boxes start after the fixed 78 bytes.
  const width: number = movie.readUInt16BE(readMp4Field(entry, 24, 2));
  const height: number = movie.readUInt16BE(readMp4Field(entry, 26, 2));
  const extensions: IMp4Box = {
    type: entry.type,
    start: readMp4Field(entry, 78, 0),
    end: entry.end,
  };
  const aspect: IMp4Box | undefined = readMp4OnlyChild(
    movie,
    extensions,
    "pasp",
    true,
  );
  const colour: IMp4Box | undefined = readMp4Children(
    movie,
    extensions.start,
    extensions.end,
  ).find(
    (box: IMp4Box): boolean =>
      box.type === "colr" &&
      movie.toString("latin1", readMp4Field(box, 0, 4), box.start + 4) ===
        "nclx",
  );

  // tkhd: the matrix follows the duration, two reserved words, layer,
  // alternate group, volume and a reserved half-word; width and height follow
  // the matrix as 16.16 values.
  const header: IMp4Box = readMp4OnlyChild(movie, track, "tkhd");
  const matrixAt: number = movie[readMp4Field(header, 0, 1)] === 1 ? 52 : 40;
  const matrix: number[] = [];
  for (let k: number = 0; k < 9; k++)
    matrix.push(movie.readInt32BE(readMp4Field(header, matrixAt + k * 4, 4)));

  const samples: ReturnType<typeof readMp4SampleTiming> = readMp4SampleTiming(
    movie,
    timing.table,
  );
  const container: IAutoMovieProductionVideoProbe["color"]["container"] =
    colour === undefined
      ? { kind: "absent" }
      : {
          kind: "nclx",
          primaries: movie.readUInt16BE(readMp4Field(colour, 4, 2)),
          transfer: movie.readUInt16BE(readMp4Field(colour, 6, 2)),
          matrix: movie.readUInt16BE(readMp4Field(colour, 8, 2)),
          fullRange: (movie[readMp4Field(colour, 10, 1)]! & 0x80) !== 0,
        };
  const brands: string[] = [];
  if (fileType !== undefined)
    for (let at: number = 8; at + 4 <= fileType.length; at += 4)
      brands.push(fileType.toString("latin1", at, at + 4));
  const divisor: number = gcd(timing.mediaTimescale, samples.duration);
  return {
    kind: "video",
    container: "mp4",
    codec: "h264",
    runtimeSeconds: timing.mediaDuration / timing.mediaTimescale,
    frameRate: {
      numerator: timing.mediaTimescale / divisor,
      denominator: samples.duration / divisor,
    },
    brands: {
      major: fileType === undefined ? "" : fileType.toString("latin1", 0, 4),
      compatible: brands,
    },
    coded: { width, height },
    trackDisplay: {
      width16_16: movie.readUInt32BE(readMp4Field(header, matrixAt + 36, 4)),
      height16_16: movie.readUInt32BE(readMp4Field(header, matrixAt + 40, 4)),
    },
    trackMatrix: matrix as IAutoMovieProductionVideoProbe["trackMatrix"],
    pixelAspect:
      aspect === undefined
        ? { kind: "implicit-square" }
        : {
            kind: "explicit",
            hSpacing: movie.readUInt32BE(readMp4Field(aspect, 0, 4)),
            vSpacing: movie.readUInt32BE(readMp4Field(aspect, 4, 4)),
          },
    presentation: {
      movieTimescale,
      mediaTimescale: timing.mediaTimescale,
      movieDuration: timing.movieDuration,
      mediaDuration: timing.mediaDuration,
      edits: timing.edits,
    },
    samples: { ...samples, timescale: timing.mediaTimescale },
    color: {
      container,
      resolved:
        container.kind === "nclx" &&
        container.primaries === srgb.primaries &&
        container.transfer === srgb.transfer &&
        container.matrix === srgb.matrix &&
        container.fullRange === srgb.fullRange
          ? { kind: "srgb", source: "container" }
          : { kind: "absent" },
    },
  };
}

/**
 * Read the audio probe from the one audio track.
 */
function readAudio(
  movie: Buffer,
  track: IMp4Box,
  movieTimescale: number,
): IAutoMovieProductionAudioProbe {
  const timing: ITrackClock = trackClock(movie, track);
  const entry: IMp4Box = timing.entry;

  // AudioSampleEntry: 8 bytes of SampleEntry, 8 reserved, then the channel
  // count, sample size, two reserved half-words and the 16.16 sample rate;
  // child boxes start after the fixed 28 bytes.
  const channels: number = movie.readUInt16BE(readMp4Field(entry, 16, 2));
  const sampleRate: number =
    movie.readUInt32BE(readMp4Field(entry, 24, 4)) >>> 16;
  const description: IAutoMovieProductionAacDescription =
    entry.type === "mp4a"
      ? readMp4AacDescription(
          movie,
          readMp4OnlyChild(
            movie,
            { ...entry, start: readMp4Field(entry, 28, 0) },
            "esds",
          ),
        )
      : {
          codec: entry.type,
          audioObjectType: 0,
          sampleRate: 0,
          channelCount: 0,
        };
  const decode: IMp4Box = readMp4OnlyChild(movie, timing.table, "stts");
  const runs: number = movie.readUInt32BE(readMp4Field(decode, 4, 4));
  let sampleCount: number = 0;
  for (let run: number = 0; run < runs; run++)
    sampleCount += movie.readUInt32BE(readMp4Field(decode, 8 + run * 8, 4));
  const edit:
    | IAutoMovieProductionAudioProbe["timebase"]["edits"][number]
    | undefined = timing.edits.length === 1 ? timing.edits[0] : undefined;
  return {
    kind: "audio",
    container: "mp4",
    codec:
      entry.type === "mp4a"
        ? `mp4a.40.${description.audioObjectType}`
        : entry.type,
    runtimeSeconds: timing.movieDuration / movieTimescale,
    channels,
    sampleRate,
    sampleCount,
    primingSamples: edit === undefined ? 0 : Math.max(0, edit.mediaTime),
    timebase: {
      movieTimescale,
      mediaTimescale: timing.mediaTimescale,
      movieDuration: timing.movieDuration,
      mediaDuration: timing.mediaDuration,
      edits: timing.edits,
    },
    sampleEntry: description,
  };
}

/**
 * Euclid's greatest common divisor of two non-negative integers.
 */
function gcd(a: number, b: number): number {
  return b === 0 ? Math.max(a, 1) : gcd(b, a % b);
}

/**
 * A 64-bit box value as a number, refusing one beyond the safe integers.
 */
function safe(value: bigint): number {
  if (
    value > BigInt(Number.MAX_SAFE_INTEGER) ||
    value < BigInt(Number.MIN_SAFE_INTEGER)
  )
    throw new Error("a box value exceeds the safe integers");
  return Number(value);
}

/**
 * Select the tracks whose media handler is `kind`.
 */
function byHandler(
  movie: Buffer,
  tracks: readonly IMp4Box[],
  kind: string,
): IMp4Box[] {
  return tracks.filter(
    (track: IMp4Box): boolean => readMp4TrackHandler(movie, track) === kind,
  );
}

interface ITrackClockMediaHeader {
  timescale: number;
  duration: bigint;
}
