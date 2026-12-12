import type {
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureRequestSource,
  IAutoMovieDeliveryContentAudit,
  IAutoMovieRetainedFrameError,
  IAutoMovieInspectionRequest,
  IAutoMovieResult,
} from "@automovie/interface";
import type { AutoMovieRenderCapture } from "@automovie/render";

import type { AutoMovieCliCaptureBackend } from "./AutoMovieCliCaptureBackend";
import type { IAutoMovieCliChromium } from "./IAutoMovieCliChromium";

/** Shared named contracts for capture operations and their focused helpers. */
export namespace AutoMovieCliCaptureTypes {
  /** Inputs for running `automovie capture`. */
  export interface Props {
    /** The tokens after `capture`. */
    args: readonly string[];

    /** The production's root folder, the working directory. */
    root: string;

    /**
     * The environment, read for `CHROME_PATH` and `FFMPEG_PATH`.
     * `AUTOMOVIE_CAPTURE_TIMING=1` emits drawn capture activity on stderr.
     */
    env: Readonly<Record<string, string | undefined>>;

    /** The caller's output sink, default standard output. */
    write?: (text: string) => void;

    /** The absolute record path verification expects this capture to write. */
    expectedRecord?: string;

    /** Receives the absolute path of this attempt's completed capture record. */
    recorded?: (file: string, text: string) => void;
  }

  /**
   * Result of splitting capture host options from request options.
   *
   * Exactly one mode is set: a drawn `module`, a video `file`, a `retained`
   * lookup or a `review` plan. An option a mode does not read was refused, so
   * it holds its default there.
   */
  export interface HostOptions {
    /** Subject module path; null for a video file and in the read modes. */
    module: string | null;

    /** Video file path; null for a drawn subject and in the read modes. */
    file: string | null;

    /** Path of the drawn subject's props JSON file, or null for none. */
    props: string | null;

    /** Root folder, or null for the default; null in the read modes. */
    out: string | null;

    /** The graphics backend Chromium draws a drawn subject with. */
    backend: AutoMovieCliCaptureBackend;

    /** Milliseconds per readiness, subject or draw operation of a drawn subject. */
    timeout: number;

    /** The role and root path a drawn capture seals for comparison, or null. */
    worldRoot: IWorldRootQuery | null;

    /** Reuse the proven stills of an interrupted drawn capture. */
    resume: boolean;

    /** Read recorded native stills instead of capturing when supplied. */
    retained: IRetainedQuery | null;

    /** A native review cadence to plan and print instead of capturing, or null. */
    review: IReviewQuery | null;

    /**
     * The remaining options, keyed by the capture request grammar; in the read
     * modes, at most the lookup's `subject`.
     */
    request: Map<string, string>;
  }

  /** A stable role and the inspection path of the root it names in this take. */
  export interface IWorldRootQuery {
    /** Role compared across takes, such as `hero`. */
    role: string;

    /** Inspection path of the sampled root node; its first name is the entity. */
    path: string;
  }

  /** The command-line part of a retained-frame lookup. */
  export type IRetainedQuery = Omit<
    IReadRetainedFramesProps,
    "root" | "render"
  >;

  /**
   * The command-line review plan: an exact frame rate, a frame range and
   * decisive intervals.
   */
  export type IReviewQuery = AutoMovieRenderCapture.INativeReviewFramePlanProps;

  /** Inputs for launching the production's Chromium instance. */
  export interface LaunchChromiumProps {
    /** Playwright's `chromium`, loaded from the production. */
    chromium: IAutoMovieCliChromium;

    /** The graphics backend Chromium draws with. */
    backend: AutoMovieCliCaptureBackend;

    /** The environment, read for `CHROME_PATH`. */
    env: Readonly<Record<string, string | undefined>>;
  }

  /** Browser settings selected for a capture backend. */
  export interface ChromiumLaunchPlan {
    /** Switches passed to Chromium. */
    args: string[];

    /** Executable to launch, or absent for Playwright's own build. */
    executablePath?: string;

    /** The backend's name as the record states it. */
    name: string;
  }

  /** Browser and backend description returned after launch. */
  export interface ChromiumLaunch {
    /** The launched Chromium browser. */
    browser: IAutoMovieCliChromium.IBrowser;

    /** Capture backend and Chromium version. */
    backend: string;
  }

  /** Clock and raster facts parsed from FFmpeg's video input log. */
  export interface VideoProbe {
    /** Absolute index of the first video stream in FFmpeg input zero. */
    streamIndex: number;

    /** Running time in seconds. */
    durationSeconds: number;

    /** Frames per second. */
    fps: number;

    /** Width in pixels. */
    width: number;

    /** Height in pixels. */
    height: number;
  }

  /** Bounded exact lookup of existing pictures in a completed capture. */
  export interface IReadRetainedFramesProps {
    /**
     * Production directory used to resolve the record and installed Render
     * package.
     */
    readonly root: string;

    /** Path to the complete capture record, relative to root or absolute. */
    readonly record: string;

    /**
     * SHA-256 of the expected record bytes, lowercase hexadecimal.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    readonly recordSha256: string;

    /** Recorded subject identity. */
    readonly subject: string;

    /** Exact capture view, such as `film` or `file`. */
    readonly view: string;

    /** Captured pass, such as `beauty`. */
    readonly pass: string;

    /** First native frame, inclusive. */
    readonly fromFrame: number;

    /** End of the requested native range, exclusive. */
    readonly endFrame: number;

    /** Maximum returned rows, 1–256 and 32 by default. */
    readonly limit?: number;

    /** Exact source evidence the caller expects to reopen. */
    readonly source: RetainedSource;

    /**
     * Render operations that read a drawn record's camera and request. Defaults
     * to the production's installed `@automovie/render`.
     */
    readonly render?: IRetainedRender;
  }

  /** The Render operations a drawn retained lookup reads its record with. */
  export interface IRetainedRender {
    /** Exact projection keys of recorded cameras. */
    readonly AutoMovieRenderInspectionCamera: IRetainedProjectionKeys;

    /** The recorded capture request grammar. */
    readonly AutoMovieRenderCapture: IRetainedRequestGrammar;

    /** The inspection request formatter. */
    readonly AutoMovieRenderInspectionRequest: IRetainedInspectionFormat;
  }

  /** Render's projection key of a recorded camera. */
  export interface IRetainedProjectionKeys {
    /** Null for a missing, invalid or older camera without a projection key. */
    recordedProjectionKey(camera: string | null): string | null;
  }

  /** Render's capture request reader. */
  export interface IRetainedRequestGrammar {
    /** Read a recorded capture request. */
    parsePlanRequest(
      source: IAutoMovieCaptureRequestSource,
    ): IAutoMovieCapturePlanRequest;
  }

  /** Render's inspection request writer. */
  export interface IRetainedInspectionFormat {
    /** Write an inspection request as its non-default keys. */
    formatRequest(
      request: IAutoMovieInspectionRequest,
    ): [key: string, value: string][];
  }

  /** Evidence identity required for a drawn or decoded capture. */
  export type RetainedSource = IDrawnSource | IVideoSource;

  /** Exact projection expected from a drawn capture. */
  export interface IDrawnSource {
    /** Discriminates a drawn capture. */
    readonly type: "drawn";
    /**
     * Canonical key returned by Render's `projectionKey` for the desired
     * camera.
     */
    readonly projectionKey: string;
  }

  /** Immutable bytes and stream expected from an encoded file. */
  export interface IVideoSource {
    /** Discriminates an encoded video file. */
    readonly type: "video";
    /**
     * SHA-256 of the expected encoded video, lowercase hexadecimal.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    readonly fileSha256: string;
    /** Absolute selected stream index in the input video. */
    readonly streamIndex: number;
  }

  /** Verified evidence or the reason a requested frame could not be opened. */
  export type RetainedFrame = IAutoMovieResult<IRetainedFrameValue, IAutoMovieRetainedFrameError>;

  /** The requested address and its verified picture, when available. */
  export interface IRetainedFrameValue {
    /** Native frame index within the requested source. */
    readonly frame: number;
    /** The authenticated PNG, or null when it could not be verified. */
    readonly picture: IRetainedPicture | null;
  }

  /** Original retained PNG and its checked file identity. */
  export interface IRetainedPicture {
    /** Absolute path of the stored PNG. */
    readonly file: string;
    /** SHA-256 of the bytes returned. */
    readonly fileSha256: string;
    /** PNG bytes from the record, including any stamped labels. */
    readonly bytes: Uint8Array;
    /**
     * Empty for delivery-mode draws or decoded file frames. Otherwise records
     * the request that affected the pixels, with the pass omitted.
     */
    readonly inspection: string;
    /** Exact decoder timestamp when reopening an encoded source. */
    readonly presentation?: IAutoMovieDeliveryContentAudit.ITimestamp;
  }

  /** Missing, ambiguous, or unverifiable picture at a requested address. */
  export type IUnavailableFrame = IAutoMovieResult.IFailure<
    IRetainedFrameValue,
    IAutoMovieRetainedFrameError
  >;

  /** The admitted record and bounded native frame lookup results. */
  export interface IRetainedFrames {
    /** Number of native indices requested before the limit. */
    readonly requested: number;
    /** Whether the response limit omitted later indices. */
    readonly truncated: boolean;
    /** Every considered native index in ascending order. */
    readonly frames: readonly RetainedFrame[];
  }
}
