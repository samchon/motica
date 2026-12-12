import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCaptureFolderOpenProps,
  IAutoMovieCapturePlan,
  IAutoMovieCapturePlanProps,
  IAutoMovieConstraintError,
  IAutoMovieInspectionViewError,
  IAutoMovieProductionFrameRate,
  IAutoMovieResult,
  IAutoMovieRunCaptureProps,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";
import type {
  AutoMovieRenderAudio,
  AutoMovieRenderCaptureFolder,
  AutoMovieRenderDrawSession,
  IAutoMovieRenderDrawActivity,
} from "@automovie/render";

import type { IOpenedCaptureHost } from "../internal/capture/IOpenedCaptureHost";
import { capturePreparedSession } from "../internal/capture/capturePreparedSession";
import { closeCaptureHost } from "../internal/capture/closeCaptureHost";
import { openCaptureHost } from "../internal/capture/openCaptureHost";
import { openCaptureSession } from "../internal/capture/openCaptureSession";
import type { AutoMovieCliCaptureBackend } from "./AutoMovieCliCaptureBackend";
import type { IAutoMovieCliCaptureHostInput } from "./IAutoMovieCliCaptureHostInput";
import type { IAutoMovieCliCaptureSessionInput } from "./IAutoMovieCliCaptureSessionInput";

/**
 * Share one built draw page and Chromium instance across subject sessions.
 *
 * Call `close` to stop the browser and server and delete the built page.
 */
export class AutoMovieCliCaptureHost {
  /** The production's Render package used by the draw page. */
  public readonly render: AutoMovieCliCaptureHost.IRender;

  /** Backend and Chromium version recorded with the capture. */
  public readonly backend: string;

  private constructor(private readonly state: IOpenedCaptureHost) {
    this.render = state.render;
    this.backend = state.backend;
  }

  /**
   * Open a draw page and launch Chromium with the production's packages.
   *
   * Release acquired resources on failure. A missing browser reports its
   * install command.
   */
  public static async open(
    props: AutoMovieCliCaptureHost.OpenProps,
  ): Promise<AutoMovieCliCaptureHost> {
    return new AutoMovieCliCaptureHost(await openCaptureHost(props));
  }

  /**
   * Open a fresh page and inject the subject and props before it loads.
   *
   * The caller owns the session. On initialization failure, close the page and
   * surface the original error.
   */
  public async session(
    props: IAutoMovieCliCaptureSessionInput,
  ): Promise<AutoMovieRenderDrawSession> {
    return openCaptureSession(this.state, props);
  }

  /**
   * Draw one subject's requested cells and close its session.
   *
   * Use the delivery clock and mouth plan for dialogue stills. Record the
   * production revision. With resume enabled, journal draws and reuse only
   * stills verified for the same capture.
   */
  public async capture(
    props: IAutoMovieCliCaptureHostInput,
  ): Promise<IAutoMovieResult<
    IAutoMovieCaptureCompleteRecord,
    IAutoMovieVideoEncodingError | IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError,
    IAutoMovieCaptureCompleteRecord | null
  >> {
    const session: AutoMovieRenderDrawSession = await this.session({
      subject: props.request.subject,
      props: props.props,
    });
    return capturePreparedSession(this.state, session, props);
  }

  /** End the browser, stop the server and delete the built page. */
  public async close(): Promise<void> {
    return closeCaptureHost(this.state);
  }
}

/** Options accepted by `AutoMovieCliCaptureHost.open`. */
export namespace AutoMovieCliCaptureHost {
  /** Receive host and draw activity synchronously as the capture proceeds. */
  export type Observer = (activity: Activity) => void;

  /** A requested operation or its successful completion. */
  export type Activity =
    | IAutoMovieRenderDrawActivity
    | IRequested
    | IAcknowledged;

  /** Host operations outside the draw-session protocol. */
  export type Stage =
    | "capture-command"
    | "vite-serve"
    | "chromium-launch"
    | "source-digest"
    | "browser-new-page"
    | "capture-run";

  /** The host is about to start a capture operation. */
  export interface IRequested {
    /** Discriminates a starting operation. */
    type: "requested";

    /** The operation about to start. */
    stage: Stage;
  }

  /** A capture operation completed successfully. */
  export interface IAcknowledged {
    /** Discriminates a completed operation. */
    type: "acknowledged";

    /** The operation that completed. */
    stage: Stage;

    /** Milliseconds the operation took, by `performance.now()`. */
    elapsedMilliseconds: number;
  }

  /** Input for loading the draw page and launching the capture browser. */
  export interface OpenProps {
    /** Production directory used to resolve the module and host packages. */
    root: string;

    /** Path of the subject module, relative to `root` or absolute. */
    module: string;

    /** The graphics backend Chromium draws with. */
    backend: AutoMovieCliCaptureBackend;

    /** The environment, read for `CHROME_PATH`. */
    env: Readonly<Record<string, string | undefined>>;

    /**
     * The time each page or draw operation may take, in milliseconds.
     *
     * Defaults to 120,000.
     */
    timeout?: number;

    /** Receive capture activity. The observer must return normally. */
    observe?: Observer;
  }

  /** The render package's operations a capture reads from its host. */
  export interface IRender {
    /** Dialogue admission and mouth planning (`AutoMovieRenderAudio`). */
    readonly AutoMovieRenderAudio: IAudio;

    /** Capture planning and drawing (`AutoMovieRenderCapture`). */
    readonly AutoMovieRenderCapture: ICapture;

    /** The capture's output folder (`AutoMovieRenderCaptureFolder`). */
    readonly AutoMovieRenderCaptureFolder: ICaptureFolder;

    /** The draw page's session (`AutoMovieRenderDrawSession`). */
    readonly AutoMovieRenderDrawSession: IDrawSession;

    /** The presentation rate (`AutoMovieRenderVideo`). */
    readonly AutoMovieRenderVideo: IVideo;
  }

  /** The dialogue operations of `AutoMovieRenderAudio`. */
  export type IAudio = Pick<typeof AutoMovieRenderAudio, "admitDialogue" | "planDialogueMouths">;

  /** What dialogue admission reads: the film sound, clock, frames and reader. */
  export type IAdmitDialogueInput = Parameters<IAudio["admitDialogue"]>[0];

  /** What mouth planning reads. */
  export type IPlanDialogueMouthsInput = Parameters<IAudio["planDialogueMouths"]>[0];

  /** The capture operations of `AutoMovieRenderCapture`. */
  export interface ICapture {
    /**
     * Admit capture layout before any drawing.
     *
     * @param props The request and the subject it is checked against.
     * @returns The plan's cells and layout or its admission findings.
     */
    plan(props: IAutoMovieCapturePlanProps): IAutoMovieResult<
      IAutoMovieCapturePlan,
      IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError,
      null
    >;

    /**
     * Draw the plan and publish its stills, contact sheets and record.
     *
     * @param props The plan, the draw function and the folder.
     * @returns The capture record, with a finding if the comparison was refused.
     */
    run(
      props: IAutoMovieRunCaptureProps,
    ): Promise<IAutoMovieResult<IAutoMovieCaptureCompleteRecord, IAutoMovieCaptureAdmissionError>>;
  }

  /** The folder operation of `AutoMovieRenderCaptureFolder`. */
  export interface ICaptureFolder {
    /**
     * Open a capture folder, refusing files the previous capture did not
     * write.
     *
     * @param props The folder and the compared round.
     * @returns The opened folder.
     */
    open(
      props: IAutoMovieCaptureFolderOpenProps,
    ): Promise<AutoMovieRenderCaptureFolder>;
  }

  /** The session operation of `AutoMovieRenderDrawSession`. */
  export interface IDrawSession {
    /**
     * Inject props before loading the draw page and describing its subject.
     *
     * @param props The page, its props and the session timeout.
     * @returns The opened session.
     */
    open(
      props: AutoMovieRenderDrawSession.IOpenProps,
    ): Promise<AutoMovieRenderDrawSession>;
  }

  /** The rate operation of `AutoMovieRenderVideo`. */
  export interface IVideo {
    /**
     * FFmpeg's exact rational presentation rate for a numeric frame rate.
     *
     * @param fps The frame rate, frames per second.
     * @returns The rate as numerator and denominator.
     */
    frameRate(fps: number): IAutoMovieResult<IAutoMovieProductionFrameRate, IAutoMovieVideoEncodingError, null>;
  }
}
