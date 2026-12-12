import type {
  AutoMovieInspectionShade,
  IAutoMovieAssertProductionVideoProfileProps,
  IAutoMovieCaptureSubject,
  IAutoMovieDeliveryContentAudit,
  IAutoMovieDeliveryDecodeError,
  IAutoMovieDialogueMouthTrack,
  IAutoMovieDrawCall,
  IAutoMovieDrawnPass,
  IAutoMovieDrawnVideoResult,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieLoudnessMeter,
  IAutoMovieProductionAudioProbe,
  IAutoMovieProductionVideoProfile,
  IAutoMovieResolveProductionVideoProfileProps,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";
import type {
  IAutoMovieRenderDrawActivity,
  IAutoMovieRenderDrawnVideoProps,
} from "@automovie/render";

import type { IAutoMovieCliCaptureSessionInput } from "../capture/IAutoMovieCliCaptureSessionInput";
import type { AutoMovieCliFfmpeg } from "../ffmpeg/AutoMovieCliFfmpeg";
import { RENDER_OPTIONS } from "../internal/render/RENDER_OPTIONS";
import { readRenderOptions } from "../internal/render/readRenderOptions";
import { renderVideoImplementation } from "../internal/render/renderVideoImplementation";
import { runRenderCommand } from "../internal/render/runRenderCommand";
import type { AutoMovieCliRenderTypes } from "./AutoMovieCliRenderTypes";

/** Public operations for the `automovie render` command. */
export namespace AutoMovieCliRender {
  /** Input for rendering one subject through its opened draw host. */
  export interface IRenderVideoInput {
    /** The opened draw host. */
    host: IRenderVideoInputHost;
    /** Production directory used to resolve render paths. */
    root: string;
    /** The subject's name, or null for the page's only subject. */
    subject: string | null;
    /** Data the subject module reads, as JSON, or null. */
    props: unknown;
    /** Output folder, relative to the root or absolute. */
    out?: string;
    /** FFmpeg executable. */
    ffmpeg: string;
    /**
     * Guide passes other than `beauty` drawn at every frame into
     * `<out>/controls/`; absent or empty draws the film alone.
     */
    passes?: readonly string[];
    /**
     * `transparent` renders a straight-alpha layer as `film.mov` with no audio,
     * into `media/automovie/<film>/transparent` by default; absent or `scene`
     * renders the film.
     */
    background?: "scene" | "transparent";
    /** Receive host progress as requests and completed operations occur. */
    observe?: (activity: IAutoMovieRenderDrawActivity) => void;
    /** Retain verified native draw data and reuse it on matching attempts. */
    checkpoint?: ICheckpoint;
  }

  /** Identity and location of an opt-in render checkpoint. */
  export interface ICheckpoint {
    /** Directory relative to the production root or absolute. */
    directory: string;
    /** SHA-256 of the exact subject inputs, dependencies and native assets. */
    identity: string;
    /** Identity of the installed render implementation and selected backend. */
    rendererIdentity: string;
  }

  /** The host object of {@link IRenderVideoInput}. */
  export type IRenderVideoInputHost = {
    /** The render package's operations the render reads. */
    render: IRenderVideoRenderer;

    /** Open the draw page for one subject. */
    session(
      props: IAutoMovieCliCaptureSessionInput,
    ): Promise<IRenderVideoSession>;
  };

  /**
   * An opened draw page for one subject, as `AutoMovieRenderDrawSession` serves
   * it.
   */
  export interface IRenderVideoSession {
    /**
     * What every drawn row records as its backend: the host's launch
     * description, then the renderer string.
     */
    readonly backend: string;

    /** The subject the page created, as a capture plans against it. */
    readonly subject: IAutoMovieCaptureSubject;

    /**
     * Close the draw page.
     *
     * @returns When the page is closed.
     */
    close(): Promise<void>;

    /**
     * Draw one frame through the subject's camera, once per pass in order.
     *
     * Calls overlap: the renderer asks for the next frames, in clock order,
     * before an earlier one settles, and a wrapping session passes them on in
     * the order asked.
     *
     * @param seconds The film second drawn.
     * @param passes The passes, in draw order.
     * @param inspectionDiagnostics `delivery` for an ordered delivery sample,
     *   whose picture stays free of review overlays.
     * @param background `transparent` draws over a transparent background and
     *   returns straight alpha.
     * @param diagnosticPass Collect diagnostics in this pass. Omit to collect
     *   them in every pass.
     * @returns The drawn passes, in the order given.
     */
    frame(
      seconds: number,
      passes: readonly AutoMovieInspectionShade[],
      inspectionDiagnostics?: IAutoMovieDrawCall["inspectionDiagnostics"],
      background?: IAutoMovieDrawCall["background"],
      diagnosticPass?: AutoMovieInspectionShade,
    ): Promise<IAutoMovieDrawnPass[]>;

    /**
     * Provide the dialogue mouths before the first draw.
     *
     * @param track The dialogue mouth track.
     * @returns When the subject has taken the track.
     */
    speak(track: IAutoMovieDialogueMouthTrack): Promise<void>;
  }

  /** The render package's operations a render reads from its draw host. */
  export interface IRenderVideoRenderer extends IRenderVideoProfileHost {
    /** The drawn video's encoding (`AutoMovieRenderVideo`). */
    readonly AutoMovieRenderVideo: IRenderVideoDraw;

    /**
     * The delivery profile, content audit and release policy
     * (`AutoMovieRenderDelivery`).
     */
    readonly AutoMovieRenderDelivery: IRenderVideoDelivery;
    /**
     * Creates the delivery loudness meter. Defaults to
     * `AutoMovieEngineSound.createLoudnessMeter`.
     */
    createAutoMovieLoudnessMeter?: (channels: 1 | 2) => IAutoMovieLoudnessMeter;
  }

  /** The drawn video's encoding, as `AutoMovieRenderVideo` serves it. */
  export interface IRenderVideoDraw {
    /**
     * Draw and encode a subject's film.
     *
     * @param props The drawn video's inputs.
     * @returns The encoded video's result.
     */
    renderDrawnVideo(
      props: IAutoMovieRenderDrawnVideoProps,
    ): Promise<IAutoMovieResult<IAutoMovieDrawnVideoResult, IAutoMovieVideoEncodingError, IAutoMovieDrawnVideoResult | null>>;
  }

  /** The render package's delivery profile constants and policy. */
  export interface IRenderVideoProfileHost {
    /**
     * The ITU-T H.273 code points that spell sRGB in an MP4 `colr` box
     * (`AutoMovieRenderMp4SrgbColour`).
     */
    readonly AutoMovieRenderMp4SrgbColour: Readonly<
      IAutoMovieProductionVideoProfile["color"]
    >;

    /** The delivery profile policy (`AutoMovieRenderDelivery`). */
    readonly AutoMovieRenderDelivery: IRenderVideoProfilePolicy;
  }

  /** The delivery profile operations of `AutoMovieRenderDelivery`. */
  export interface IRenderVideoProfilePolicy {
    /**
     * Refuse an audio track outside the production AAC profile.
     *
     * @param actual The probed audio track.
     */
    assertAacProfile(actual: IAutoMovieProductionAudioProbe): void;

    /**
     * Refuse a track that differs from its expected delivery profile.
     *
     * @param props The probed track and its expected profile.
     */
    assertVideoProfile(
      props: IAutoMovieAssertProductionVideoProfileProps,
    ): void;

    /**
     * Resolve the fixed H.264-in-MP4 delivery profile.
     *
     * @param props The authored raster and rate.
     * @returns The delivery profile.
     */
    resolveVideoProfile(
      props: IAutoMovieResolveProductionVideoProfileProps,
    ): IAutoMovieProductionVideoProfile;
  }

  /** The delivery operations of `AutoMovieRenderDelivery` a render calls. */
  export interface IRenderVideoDelivery
    extends IRenderVideoProfilePolicy, IRenderVideoReleasePolicy {
    /**
     * Audit decoded evidence against commissioned content rules.
     *
     * @param props The decoded evidence and the commissioned presentation.
     * @returns The audit's decision and findings.
     */
    auditContent(
      props: IAutoMovieDeliveryContentAudit.IProps,
    ): IAutoMovieDeliveryContentAudit.IResult;
  }

  /** The release decisions of `AutoMovieRenderDelivery`. */
  export interface IRenderVideoReleasePolicy {
    /**
     * Only confirmed errors block delivery.
     *
     * @param finding The inspection finding.
     * @returns Whether it blocks delivery.
     */
    isBlockingInspectionFinding(
      finding: IAutoMovieInspectionDiagnostics.IFinding,
    ): boolean;

    /**
     * Required coverage is unresolved when deferred or unsupported.
     *
     * @param coverage The coverage row.
     * @returns Whether it leaves required coverage unresolved.
     */
    isUnresolvedRequiredCoverage(
      coverage: IAutoMovieInspectionDiagnostics.ICoverage,
    ): boolean;
  }

  /**
   * Run FFmpeg once with the given arguments, resolving with its error output,
   * where FFmpeg writes its log, when it exits as `accept` allows (status 0 by
   * default) and rejecting otherwise. `output` receives the child's output
   * chunks as it writes them.
   */
  export type RunFfmpeg = (
    binary: string,
    args: readonly string[],
    accept?: (code: number | null) => boolean,
    output?: AutoMovieCliFfmpeg.IOutput,
  ) => Promise<string>;

  /** Result paths and frame count for one rendered subject. */
  export interface IRenderVideoResult {
    /** Path of the published video file. */
    video: string;

    /** Path of the published `render-report.json`. */
    report: string;

    /** Number of frames encoded. */
    frames: number;
    /** The path of the installed controls directory, or null when absent. */
    controls: string | null;
    /** The backend that actually drew the source frames. */
    backend: string;
  }

  /** Files published for a refused or failed render attempt. */
  export interface IRenderFailureOutput {
    /** Report containing the attempt's diagnostics and measurements. */
    readonly report: string;

    /** Retained encoded candidate when the release audit blocked it. */
    readonly candidate: string | null;
  }

  /** Findings from drawing, encoding and delivery verification. */
  export type IRenderError = IAutoMovieVideoEncodingError | IAutoMovieDeliveryDecodeError;

  /**
   * Command options admitted by `readOptions`, written `--<name>`; of the
   * capture request grammar the command takes only `subject`, the subject
   * rendered, and `passes`, the control channels drawn beside the film at
   * every frame.
   */
  export const OPTIONS: readonly string[] = RENDER_OPTIONS;

  /** Separate render-owned options from the remaining capture request. */
  export function readOptions(
    values: ReadonlyMap<string, string>,
  ): AutoMovieCliRenderTypes.Options {
    return readRenderOptions(values);
  }

  /**
   * Publish one subject's video after delivery checks pass.
   *
   * A failed attempt preserves the last approved video. Its report includes
   * available progress, frame receipts and scene audit. A checkpoint retains
   * verified source frames.
   *
   * The default is `film.mp4`, with optional guide passes in `controls/`. A
   * transparent render writes a silent straight-alpha `film.mov` in its layer
   * folder.
   */
  export function renderVideo(
    props: AutoMovieCliRender.IRenderVideoInput,
    run: RunFfmpeg | undefined = undefined,
  ): Promise<IAutoMovieResult<IRenderVideoResult, IRenderError, IRenderFailureOutput | null>> {
    return renderVideoImplementation(props, run);
  }

  /** Run `automovie render` in a production. */
  export async function render(
    props: AutoMovieCliRenderTypes.RenderProps,
  ): Promise<number> {
    return runRenderCommand(props);
  }
}
