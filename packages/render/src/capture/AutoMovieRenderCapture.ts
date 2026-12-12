import type {
  IAutoMovieAssertCaptureClockExpected,
  IAutoMovieAssertCaptureClockHost,
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCapturePlan,
  IAutoMovieCapturePlanProps,
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureRequestEntry,
  IAutoMovieCaptureRequestSource,
  IAutoMovieCaptureSubject,
  IAutoMovieConstraintError,
  IAutoMovieInspectionViewError,
  IAutoMoviePlanVideoFramesProps,
  IAutoMoviePlaybackEvent,
  IAutoMovieResult,
  IAutoMovieRetainedRootError,
  IAutoMovieRetainedWorldRootComparison,
} from "@automovie/interface";

import { assertCaptureClock } from "../internal/capture-host/assertCaptureClock";
import { compareRounds as compareRoundsInternal } from "../internal/capture-host/compareRounds";
import { compareWorldRoots as compareWorldRootsInternal } from "../internal/capture-host/compareWorldRoots";
import { formatCapturePlanRequest } from "../internal/capture-host/formatCapturePlanRequest";
import { parseCapturePlanRequest } from "../internal/capture-host/parseCapturePlanRequest";
import { planCaptureArtifactUrl } from "../internal/capture-host/planCaptureArtifactUrl";
import { planCaptureReviewFrames } from "../internal/capture-host/planCaptureReviewFrames";
import { planCaptureVideoFrames } from "../internal/capture-host/planCaptureVideoFrames";
import { planRenderCapture } from "../internal/capture-host/planRenderCapture";
import { readCaptureArguments } from "../internal/capture-host/readCaptureArguments";
import { resolveCaptureCue } from "../internal/capture-host/resolveCaptureCue";
import { run as runInternal } from "../internal/capture-host/run";
import { runVideo as runVideoInternal } from "../internal/capture-host/runVideo";

/** Plan, record and compare captures. */
export namespace AutoMovieRenderCapture {
  /**
   * Compare current and earlier stills on comparison sheets.
   *
   * Cell matching requires equal selection, time, view and pass. Compare
   * resolved cameras when both are supplied. Time matching pairs by selection,
   * time and pass, using equal views to disambiguate repeated keys.
   *
   * Write a difference image for changed pairs on the same named backend.
   * Report failed, ambiguous, unmatched or changed cells with their causes.
   * Compare diagnostics from the reduced findings of both rounds.
   */
  export const compareRounds: typeof compareRoundsInternal = compareRoundsInternal;

  /**
   * Compare world-root positions in two retained captures.
   *
   * Verify each sealed manifest, complete record, source inputs and still.
   * Pair by native presentation time, played cue or phase of corresponding
   * intervals. Return displacement in world metres with both witnesses.
   * Report the first input that prevents comparison.
   *
   * @param props Both retained sides and their correspondence.
   * @returns The comparison or the reason it could not be made.
   */
  export function compareWorldRoots(
    props: IAutoMovieRetainedWorldRootComparison.IProps,
  ): Promise<IAutoMovieResult<IAutoMovieRetainedWorldRootComparison.ICompared, IAutoMovieRetainedRootError, null>> {
    return compareWorldRootsInternal(props);
  }

  /**
   * Write canonical capture request values for `parsePlanRequest`.
   *
   * Omit default values and preserve numeric round trips. Write one pass as
   * `shade` and multiple passes as `passes`.
   */
  export function formatPlanRequest(
    request: IAutoMovieCapturePlanRequest,
  ): IAutoMovieCaptureRequestEntry[] {
    return formatCapturePlanRequest(request);
  }

  /**
   * Parse the shared capture grammar for the inspector and CLI.
   *
   * See `docs/capture-requests.md` for keys and defaults. Bare switches are
   * enabled. Refuse duplicate, unknown, invalid or conflicting keys by name.
   * Subject-specific time and view admission belongs to `plan`.
   */
  export function parsePlanRequest(
    source: IAutoMovieCaptureRequestSource,
  ): IAutoMovieCapturePlanRequest {
    return parseCapturePlanRequest(source);
  }

  /**
   * Admit a capture request and assign its sheet cells before drawing.
   *
   * Order cells by stage, selection, time, view and pass. Name times to the
   * millisecond and refuse name collisions. Refuse unavailable views, unmatched
   * marks or sweeps, out-of-bounds times and invalid build-up stages.
   *
   * Hide absent parts at each stage. Stage colours affect beauty and clay.
   * Authored colour overrides take precedence.
   */
  export function plan(
    props: IAutoMovieCapturePlanProps,
  ): IAutoMovieResult<IAutoMovieCapturePlan, IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError, null> {
    return planRenderCapture(props);
  }

  /**
   * Resolve a played cue on the shot and output clocks.
   *
   * Provide a zero-based sequence entry when the cue plays more than once.
   * Refuse missing, ambiguous or out-of-range occurrences by subject and cue.
   *
   * @param subject Named source and its played occurrences, ending at its
   *   duration.
   * @param cue Exact source identifier with an optional zero-based sequence
   *   entry.
   * @returns A copy of the selected occurrence, including actor and action
   *   identity.
   */
  export function resolveCue(
    subject: Pick<
      IAutoMovieCaptureSubject,
      "name" | "durationSeconds" | "playedCues"
    >,
    cue: IAutoMovieCapturePlanRequest.ICue,
  ): IAutoMovieResult<Readonly<IAutoMoviePlaybackEvent>, IAutoMovieCaptureAdmissionError, null> {
    return resolveCaptureCue(subject, cue);
  }

  /** An exact uniform native frame grid and the interval to review. */
  export interface INativeReviewFramePlanProps {
    /** Positive numerator and denominator in frames per second. */
    frameRate: readonly [number, number];
    /** First and last native indices, both included. */
    frames: readonly [number, number];
    /** Keep every native frame in these inclusive decisive intervals. */
    decisive?: readonly (readonly [number, number])[];
  }

  /** Native indices and planned cadence for the requested interval. */
  export interface INativeReviewFramePlan {
    /** A source below ten frames per second cannot meet the review cadence. */
    type: "planned" | "source-rate-below-review";
    /** Endpoints and selected native indices in strictly ascending order. */
    frames: readonly number[];
    /** Largest gap in seconds as an exact fraction, or null for a single frame. */
    largestGap: readonly [number, number] | null;
  }

  /**
   * Choose native review frames at intervals of at most 0.1 seconds.
   *
   * Keep both endpoints and all decisive frames. A slower grid retains every
   * sample and reports the cadence shortfall.
   */
  export function planReviewFrames(
    props: AutoMovieRenderCapture.INativeReviewFramePlanProps,
  ): AutoMovieRenderCapture.INativeReviewFramePlan {
    return planCaptureReviewFrames(props);
  }

  /**
   * Plan exact FFmpeg frame selection without constant-rate resampling.
   *
   * Write 8-bit RGB stills as `s00000.png` and onward in ascending index order.
   * Default to the first video stream. With `presentation`, report each selected
   * frame's original PTS. Refuse an empty list or invalid frame or stream index.
   */
  export function planVideoFrames(
    props: IAutoMoviePlanVideoFramesProps,
  ): string[] {
    return planCaptureVideoFrames(props);
  }

  /**
   * Read capture options from CLI arguments.
   *
   * Accept `--key value`, `--key=value` and bare `--key`. A following argument
   * starting with `--` begins the next option. Refuse duplicate keys or stray
   * arguments.
   */
  export function readArguments(
    argv: readonly string[],
  ): Map<string, string> {
    return readCaptureArguments(argv);
  }

  /**
   * Draw and write planned stills, sheets and the capture record.
   *
   * Ask for draws in plan order, up to two cells ahead of the one being
   * written, and write every still, sheet and journal entry in plan order.
   * Record a failed cell and continue if drawing fails or returns the wrong
   * raster. Preserve straight alpha in graphics stills.
   *
   * Under resume and reuse, reuse only cells with verified seals and stills.
   * Claim files in the running record before writing them. Remove resume
   * entries before writing the complete record.
   */
  export const run: typeof runInternal = runInternal;

  /**
   * Capture native stills around requested times and detected cuts.
   *
   * Admit the request before touching the folder. Reject played cues, views,
   * passes, sweeps, inspection and explicit times between video frames.
   * Record the source clock when provided by extraction. Missing frames become
   * failed cells.
   */
  export const runVideo: typeof runVideoInternal = runVideoInternal;

  /**
   * Require a ready page with the commissioned duration and frame rate.
   *
   * The frame count must equal the integer product `durationSeconds * fps`.
   *
   * @param host Values read from the capture page.
   * @param expected The commissioned duration and rate.
   */
  export function assertClock(
    host: IAutoMovieAssertCaptureClockHost,
    expected: IAutoMovieAssertCaptureClockExpected,
  ): void {
    assertCaptureClock(host, expected);
  }

  /**
   * Set capture parameters and remove autoplay from a local review URL.
   *
   * Accept HTTP loopback hosts. Preserve the path and unrelated options.
   *
   * @param requested The review page URL.
   * @param parameters Capture parameters to set, such as raster and range.
   * @returns The capture URL.
   */
  export function planUrl(
    requested: string,
    parameters: Readonly<Record<string, string>>,
  ): string {
    return planCaptureArtifactUrl(requested, parameters);
  }
}
