import type {
  IAutoMovieAuditEncodedPresentationExpected,
  IAutoMovieAuditEncodedPresentationProbe,
} from "@automovie/interface";

import type { IProbedEncodedStream } from "./IProbedEncodedStream";

/**
 * Check an encoded delivery's probe against its commissioned profile.
 *
 * The profile is exactly one H.264 video stream of the raster and integer
 * frame rate and one AAC audio stream of the sample rate and channel count,
 * each starting at zero and presenting exactly the commissioned whole seconds
 * in its own rational time base, so AAC end padding never passes for film
 * duration. The audit refuses missing or extra streams, wrong codecs, rasters
 * or rates, and truncated or extended presentations. It cannot establish
 * listening or picture quality.
 *
 * @param probe FFprobe `-show_streams -of json` output, parsed.
 * @param expected The commissioned profile.
 * @throws When the duration is under one second, or the streams, codecs,
 *   rasters, rates or presentations differ from the profile.
 */
export function auditEncodedPresentation(
  probe: IAutoMovieAuditEncodedPresentationProbe,
  expected: IAutoMovieAuditEncodedPresentationExpected,
): void {
  if (expected.durationSeconds < 1)
    throw new Error("Invalid encoded presentation audit input");
  const records: readonly IProbedEncodedStream[] = probe.streams;
  if (records.length !== 2)
    throw new Error("Delivery requires exactly a video and an audio stream");
  const video: IProbedEncodedStream | undefined = records.find(
    (s: IProbedEncodedStream): boolean => s.codec_type === "video",
  );
  const audio: IProbedEncodedStream | undefined = records.find(
    (s: IProbedEncodedStream): boolean => s.codec_type === "audio",
  );
  if (
    video === undefined ||
    audio === undefined ||
    video.codec_name !== "h264" ||
    video.width !== expected.width ||
    video.height !== expected.height ||
    video.avg_frame_rate !== `${expected.fps}/1` ||
    audio.codec_name !== "aac" ||
    audio.sample_rate !== String(expected.sampleRate ?? 48000) ||
    audio.channels !== (expected.channels ?? 2)
  )
    throw new Error(
      "Encoded presentation differs from the commissioned media profile",
    );
  for (const stream of records) {
    const base: RegExpExecArray | null = /^(\d+)\/(\d+)$/u.exec(
      String(stream.time_base),
    );
    const duration: string = String(stream.duration_ts);
    if (
      base === null ||
      !/^\d+$/u.test(duration) ||
      Number(stream.start_time) !== 0 ||
      BigInt(base[1]!) < 1n ||
      BigInt(base[2]!) < 1n ||
      BigInt(duration) * BigInt(base[1]!) !==
        BigInt(expected.durationSeconds) * BigInt(base[2]!)
    )
      throw new Error(
        "Encoded stream has a nonzero start or an inexact commissioned duration",
      );
  }
}
