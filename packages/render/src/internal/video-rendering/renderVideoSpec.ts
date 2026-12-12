import type {
  IAutoMovieRenderAdapters,
  IAutoMovieRenderResult,
  IAutoMovieRenderSpec,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";

import { ffmpegArgs } from "../encoded-media/ffmpegArgs";
import { framePattern } from "../encoded-media/framePattern";
import { refuseVideoEncoding } from "./refuseVideoEncoding";
import { videoBackendFailure } from "./videoBackendFailure";

/**
 * Render a clip of `durationSeconds` into a video, deterministically: compute
 * the frame schedule, capture each frame through the host adapter at its
 * exact `t = i / fps`, then encode the sequence with the pinned ffmpeg args.
 *
 * The schedule and effect order are deterministic; pixel and encoder output
 * depend on the supplied host. The host also owns file and task cleanup when
 * capture or encoding fails.
 */
export async function renderVideoSpec(
  spec: IAutoMovieRenderSpec,
  durationSeconds: number,
  dir: string,
  outputPath: string,
  adapters: IAutoMovieRenderAdapters,
): Promise<IAutoMovieResult<IAutoMovieRenderResult, IAutoMovieVideoEncodingError, IAutoMovieRenderResult.ICapture | null>> {
  const fps: number = spec.frameFormat.fps;
  const count: number = fps > 0 && durationSeconds > 0
    ? Math.round(durationSeconds * fps)
    : 0;
  if (!(count > 0) || count > Number.MAX_SAFE_INTEGER)
    return refuseVideoEncoding(
      "clock", "$input.durationSeconds", { durationSeconds, fps, count },
      "A positive safe-integer frame count after rounding.",
      count > Number.MAX_SAFE_INTEGER
        ? "The encoded frame count must be a safe integer"
        :
      `renderVideo requires at least one frame; fps ${spec.frameFormat.fps} and duration ${durationSeconds} produced zero frames`,
      "Adjust the frame rate or clip duration.",
    );
  const inputPattern: string = `${dir}/${framePattern()}`;
  const args: string[] = ffmpegArgs(spec, inputPattern, outputPath);
  const capture: IAutoMovieRenderResult.ICapture = {
    frameCount: 0,
    times: [],
    frames: [],
    frameDir: dir,
    inputPattern,
    ffmpegArgs: args,
  };
  for (let index: number = 0; index < count; ++index) {
    const timeSeconds: number = index / fps;
    try {
      const path: string = await adapters.captureFrame(timeSeconds, index, dir);
      capture.frames.push({ index, timeSeconds, path });
      capture.times.push(timeSeconds);
      ++capture.frameCount;
    } catch (cause: unknown) {
      return {
        success: false,
        value: capture.frameCount === 0 ? null : capture,
        errors: [videoBackendFailure("draw", "$input.adapters.captureFrame", cause, timeSeconds)],
      };
    }
  }
  try {
    const output: string = await adapters.encode(args, outputPath);
    return { success: true, value: { ...capture, output } };
  } catch (cause: unknown) {
    return {
      success: false,
      value: capture,
      errors: [videoBackendFailure("encode", "$input.adapters.encode", cause)],
    };
  }
}
