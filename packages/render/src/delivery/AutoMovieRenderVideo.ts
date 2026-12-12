import type {
  IAutoMoviePlanAlphaWrapProps,
  IAutoMoviePlanVideoEncodingProps,
  IAutoMovieProductionFrameRate,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
  IAutoMovieVideoEncodingPlan,
} from "@automovie/interface";

import { planVideoAlphaWrap } from "../internal/video-rendering/planVideoAlphaWrap";
import { planVideoEncoding as planVideoEncodingInternal } from "../internal/video-rendering/planVideoEncoding";
import { readVideoFrameRate } from "../internal/video-rendering/readVideoFrameRate";
import { renderDrawnVideo as renderDrawnVideoInternal } from "../internal/video-rendering/renderDrawnVideo";
import { renderPreview as renderPreviewInternal } from "../internal/video-rendering/renderPreview";
import { renderVideoSpec as renderInternal } from "../internal/video-rendering/renderVideoSpec";
import { renderVideoSpecAndSee as renderAndSeeInternal } from "../internal/video-rendering/renderVideoSpecAndSee";

/** Public operations for Auto Movie Render Video. */
export namespace AutoMovieRenderVideo {
  /**
   * Render a clip and return the encoded output plus explicit frame artifacts.
   * The function still performs only deterministic orchestration over injected
   * host I/O; its value is the metadata contract that lets an agent inspect
   * what was captured without guessing paths or sample times.
   */
  export const renderAndSee: typeof renderAndSeeInternal = renderAndSeeInternal;

  /**
   * Render a clip of `durationSeconds` into a video, deterministically: compute
   * the frame schedule, capture each frame through the host adapter at its
   * exact `t = i / fps`, then encode the sequence with the pinned ffmpeg args.
   *
   * The schedule and effect order are deterministic; pixel and encoder output
   * depend on the supplied host. The host also owns file and task cleanup when
   * capture or encoding fails.
   */
  export const render: typeof renderInternal = renderInternal;

  /** Return FFmpeg's exact rational presentation rate for a numeric frame rate. */
  export function frameRate(
    fps: number,
  ): IAutoMovieResult<IAutoMovieProductionFrameRate, IAutoMovieVideoEncodingError, null> {
    return readVideoFrameRate(fps);
  }

  /**
   * Draw and encode every native frame on the subject's clock.
   *
   * Write each frame through the supplied host before encoding. The host can
   * observe completed writes and a partial scene audit after interrupted
   * drawing. A partial audit counts only observations on the output grid it
   * actually visited. File retention belongs to the host.
   */
  export const renderDrawnVideo: typeof renderDrawnVideoInternal = renderDrawnVideoInternal;

  /**
   * Stream a silent diagnostic clip over the selected source interval.
   *
   * Sample from the inclusive source start at the requested frame rate and
   * stop before the source out-point. The encoder receives those pictures at
   * the frame rate scaled by playback speed. Each receipt keeps its exact
   * source second.
   *
   * Give each overlapping preview its own draw session so that the framing
   * prepared over one preview's interval stays available through its last sample.
   */
  export const renderPreview: typeof renderPreviewInternal = renderPreviewInternal;
  /** Plan a lossless, silent QuickTime wrapper for transparent PNG frames. */
  export function planAlphaWrap(
    props: IAutoMoviePlanAlphaWrapProps,
  ): IAutoMovieResult<string[], IAutoMovieVideoEncodingError, null> {
    return planVideoAlphaWrap(props);
  }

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
   * Findings identify an invalid clock, raster or soundtrack path.
   */
  export function planVideoEncoding(
    props: IAutoMoviePlanVideoEncodingProps,
  ): IAutoMovieResult<IAutoMovieVideoEncodingPlan, IAutoMovieVideoEncodingError, null> {
    return planVideoEncodingInternal(props);
  }
}
