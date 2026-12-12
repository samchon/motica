import { launchCaptureChromium } from "../internal/capture/launchCaptureChromium";
import { planCaptureChromiumLaunch } from "../internal/capture/planCaptureChromiumLaunch";
import { readCaptureHostOptions } from "../internal/capture/readCaptureHostOptions";
import { readCaptureRetainedFrames } from "../internal/capture/readCaptureRetainedFrames";
import { readCaptureVideoProbe } from "../internal/capture/readCaptureVideoProbe";
import { runCaptureCommand } from "../internal/capture/runCaptureCommand";
import type { AutoMovieCliCaptureBackend } from "./AutoMovieCliCaptureBackend";
import type { AutoMovieCliCaptureTypes } from "./AutoMovieCliCaptureTypes";

/** Run capture commands and read captured output. */
export namespace AutoMovieCliCapture {
  /** Capture a production subject or the frames of an encoded video file. */
  export async function capture(
    props: AutoMovieCliCaptureTypes.Props,
  ): Promise<number> {
    return runCaptureCommand(props);
  }

  /**
   * Read verified native PNGs from a complete capture.
   *
   * Pin the record digest and check each frame's bytes, view, pass and source
   * identity. Empty inspection identifies a delivery-mode draw. Every result
   * includes its native frame address. A missing or ambiguous frame carries
   * its findings and a null picture. An invalid record or request rejects the
   * lookup.
   */
  export async function readRetainedFrames(
    props: AutoMovieCliCaptureTypes.IReadRetainedFramesProps,
  ): Promise<AutoMovieCliCaptureTypes.IRetainedFrames> {
    return readCaptureRetainedFrames(props);
  }

  /** Launch headless Chromium for the requested capture backend. */
  export async function launchChromium(
    props: AutoMovieCliCaptureTypes.LaunchChromiumProps,
  ): Promise<AutoMovieCliCaptureTypes.ChromiumLaunch> {
    return launchCaptureChromium(props);
  }

  /** Plan Chromium switches and executable for a capture backend. */
  export function planChromiumLaunch(
    backend: AutoMovieCliCaptureBackend,
    env: Readonly<Record<string, string | undefined>>,
  ): AutoMovieCliCaptureTypes.ChromiumLaunchPlan {
    return planCaptureChromiumLaunch(backend, env);
  }

  /** Separate capture host options from the capture request options. */
  export function readHostOptions(
    values: ReadonlyMap<string, string>,
  ): AutoMovieCliCaptureTypes.HostOptions {
    return readCaptureHostOptions(values);
  }

  /**
   * Read the first video stream's absolute index, raster and nominal clock from
   * FFmpeg's first-input log. The filter's rational rate wins when available.
   * Actual picture PTS requires the later selected extraction.
   */
  export function readVideoProbe(
    log: string,
  ): AutoMovieCliCaptureTypes.VideoProbe {
    return readCaptureVideoProbe(log);
  }
}
