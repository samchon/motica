import type { IAutoMovieCapturedFrame } from "./IAutoMovieCapturedFrame";

/**
 * The outcome of a render: encoded video plus frame metadata an agent can
 * inspect without inferring paths from the ffmpeg pattern.
 */
export interface IAutoMovieRenderResult extends IAutoMovieRenderResult.ICapture {
  /** Path to the encoded video (the adapter's `encode` output). */
  output: string;
}

/** Artifacts produced while capturing video frames. */
export namespace IAutoMovieRenderResult {
  /** Frame artifacts available before encoding. */
  export interface ICapture {
    /** Number of frames captured. */
    frameCount: number;

    /** The clip-local sample instants, one per frame (`t = i / fps`). */
    times: number[];

    /** Captured frame artifacts in encode order. */
    frames: IAutoMovieCapturedFrame[];

    /** Directory passed to each `captureFrame` call. */
    frameDir: string;

    /** FFmpeg input pattern for the frame sequence. */
    inputPattern: string;

    /** Exact FFmpeg arguments planned for encoding. */
    ffmpegArgs: string[];
  }
}
