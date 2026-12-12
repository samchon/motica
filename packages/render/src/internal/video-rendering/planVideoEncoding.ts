import type {
  IAutoMoviePlanVideoEncodingProps,
  IAutoMovieRenderSpec,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
  IAutoMovieVideoEncodingPlan,
} from "@automovie/interface";

import { ffmpegArgs } from "../encoded-media/ffmpegArgs";
import { framePattern } from "../encoded-media/framePattern";
import { MAXIMUM_FRAMES } from "./MAXIMUM_FRAMES";
import { readVideoFrameRate } from "./readVideoFrameRate";
import { refuseVideoEncoding } from "./refuseVideoEncoding";

/**
 * Admit a drawn video's exact clock and raster and plan the one FFmpeg run
 * that encodes its frames, with an optional soundtrack.
 *
 * The frame count is `durationSeconds × fps` and must be a whole number from
 * 1 to a million, so the clock has no partial frame to round. The raster must
 * be positive and even on both sides, which the `yuv420p` chroma layout
 * needs. The encoder and following audit share the exact rational rate
 * selected for the commissioned numeric frame rate. The arguments are
 * `ffmpegArgs` over the frame pattern in `frameDir` (BT.709 full-range
 * samples tagged as sRGB, no B-frames), quiet below warnings, with the movie
 * and video track timescales both set to the exact rate's numerator so a
 * frame lasts its denominator in ticks and the movie clock never rounds the
 * runtime, four encoder threads and the `medium` preset, `-frames:v` and `-t`
 * pinned to the clock, and the video stream mapped explicitly; a soundtrack
 * is the second input, padded with silence (`apad`) and cut at the clock as
 * 48 kHz stereo AAC at 192 kb/s, and without one the output has no audio
 * stream.
 *
 * Clock, raster and path refusals identify the authored input.
 */
export function planVideoEncoding(
  props: IAutoMoviePlanVideoEncodingProps,
): IAutoMovieResult<IAutoMovieVideoEncodingPlan, IAutoMovieVideoEncodingError, null> {
  const { fps, width, height }: IAutoMovieRenderSpec["frameFormat"] =
    props.spec.frameFormat;
  // The clock must hold whole frames: the nearest whole count must give back
  // the clock exactly.
  const frameCount: number = Math.round(props.durationSeconds * fps);
  if (
    fps <= 0 ||
    props.durationSeconds <= 0 ||
    frameCount / fps !== props.durationSeconds ||
    frameCount < 1 ||
    frameCount > MAXIMUM_FRAMES
  )
    return refuseVideoEncoding(
      "clock", "$input.durationSeconds", { seconds: props.durationSeconds, fps, frameCount },
      `A positive clock containing 1 to ${MAXIMUM_FRAMES} whole frames.`,
      `A video of ${props.durationSeconds} s at ${fps} fps is not a whole number of frames from 1 to ${MAXIMUM_FRAMES}`,
      "Set the duration to a whole output frame count divided by the frame rate.",
    );
  if (
    ![width, height].every(
      (size: number): boolean => size > 0 && size % 2 === 0,
    )
  )
    return refuseVideoEncoding(
      "raster", "$input.spec.frameFormat", { width, height },
      "Positive, even width and height in pixels.",
      `A video raster of ${width}x${height} is not positive and even on both sides`,
      "Choose a positive even width and height for the output raster.",
    );
  if (props.audio !== null && props.audio.trim() === "")
    return refuseVideoEncoding(
      "audio", "$input.audio", props.audio, "A soundtrack path or null.",
      "A video's soundtrack path is blank",
      "Supply the complete soundtrack path or select a silent output.",
    );

  const admitted = readVideoFrameRate(fps, "$input.spec.frameFormat.fps");
  if (!admitted.success) return admitted;
  const frameRate: IAutoMovieVideoEncodingPlan["frameRate"] = admitted.value;
  const { numerator, denominator } = frameRate;
  const rate =
    denominator === 1 ? String(numerator) : [numerator, denominator].join("/");
  const base: string[] = ffmpegArgs(
    props.spec,
    `${props.frameDir}/${framePattern()}`,
    props.outputPath,
  );
  base[base.indexOf("-framerate") + 1] = rate;
  base[base.indexOf("-r") + 1] = rate;
  const codec: number = base.indexOf("-c:v");
  const value: IAutoMovieVideoEncodingPlan = {
    frameCount,
    frameRate,
    args: [
      "-v",
      "warning",
      ...base.slice(0, codec),
      ...(props.audio === null ? [] : ["-i", props.audio]),
      ...base.slice(codec, -1),

      // One clock for the movie and the video track, ticking once per
      // `numerator`: each frame lasts `denominator` ticks exactly, and the
      // track and edit durations are the media duration in the same ticks.
      "-movie_timescale",
      String(numerator),
      "-video_track_timescale",
      String(numerator),
      "-threads",
      "4",
      "-preset",
      "medium",
      "-frames:v",
      String(frameCount),
      "-map",
      "0:v:0",
      ...(props.audio === null
        ? ["-an"]
        : [
            "-map",
            "1:a:0",
            "-af",
            "apad",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "48000",
            "-ac",
            "2",
          ]),
      "-t",
      String((frameCount * denominator) / numerator),
      props.outputPath,
    ],
  };
  return { success: true, value };
}
