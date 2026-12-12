import * as THREE from "three";

import { applyCaptureCanvasSize as applyCaptureCanvasSizeInternal } from "../internal/display/applyCaptureCanvasSize";
import { controlDisplayFrame } from "../internal/display/controlDisplayFrame";
import { createDisplayClock } from "../internal/display/createDisplayClock";
import { createViewportResize as createViewportResizeInternal } from "../internal/display/createViewportResize";
import "../internal/display/declareCompletedFrameEvent";
import { publishDisplayFrame } from "../internal/display/publishDisplayFrame";
import { redrawDisplayFrame } from "../internal/display/redrawDisplayFrame";
import { saveDisplayFrame } from "../internal/display/saveDisplayFrame";

/** Track, publish and save completed display frames. */
export namespace AutoMovieViewerDisplay {
  /** Track the requested and completed display times separately. */
  export interface IClock {
    /** Last completed time in seconds. */
    current(): number;
    /** Run a producer under its requested scene time. */
    run(seconds: number, produce: () => void): void;
    /** Commit the requested time, or the active producer time, as completed. */
    complete(seconds?: number): number;
  }

  /** Ports for staging and publishing completed display generations. */
  export interface IPublicationRequest {
    /** Copy the original completed snapshot; false leaves pending state intact. */
    copy(): boolean;
    /** Start encoding/upload after a successful copy. */
    start(session: string, generation: number): void;
    /** Release the caller's pending snapshot and close publication. */
    release(): void;
  }

  /** Lifecycle controls for a completed display publication. */
  export interface IPublication {
    /** Whether publication remains available, including while staged. */
    active(): boolean;
    /** Stage an original snapshot without publishing its generation. */
    prepare(): boolean;
    /** Commit a staged snapshot or copy and publish the active display. */
    commit(session: string, generation: number): boolean;
    /** Copy and publish a changed display using its current identity. */
    changed(): boolean;
    /** Release resources and forbid further publication. */
    dispose(): void;
  }

  /** Inputs for copying and asynchronously saving completed display frames. */
  export interface ISaveRequest {
    /** Display canvas to copy when no custom paint port is supplied. */
    canvas: HTMLCanvasElement;
    /** Metadata observed at the completed draw boundary. */
    observe(): IDisplayMetadata | undefined;
    /** Paint visible layers onto the copy surface instead of copying the canvas. */
    paint?(surface: HTMLCanvasElement): void;
    /** Retain the encoded bitmap for graphics recovery. */
    retain?(blob: Blob): void;
  }

  /** Canvas ports for opt-in frame events. */
  export interface IFrameCanvas {
    /** Read the opt-in observer attribute. */
    getAttribute?(name: string): string | null;
    /** Deliver the completed-frame event to the canvas's listeners. */
    dispatchEvent?(
      event: HTMLElementEventMap["automovie:completed-frame"],
    ): boolean;
  }

  /** Inputs for publishing one completed frame to an opted-in canvas. */
  export interface IPublishCompletedFrameRequest {
    /** Canvas whose observer attribute controls event delivery. */
    canvas: IFrameCanvas;
    /** The completed frame to publish. */
    frame: ICompletedFrame;
    /** Mark an explicit original redraw as changed. */
    explicitDraw?: boolean;
  }

  /** Inputs for a validated original-producer redraw. */
  export interface IRedrawCompletedFrameRequest {
    /** Requested scene time, seconds. */
    seconds: number;
    /** The producer's observations and callbacks. */
    options: IRedrawCompletedFrameOptions;
  }

  /** Producer observations and callbacks used to validate one redraw. */
  export interface IRedrawCompletedFrameOptions {
    /** Actual completed publication count. */
    completedCount(): number;
    /** Actual last completed scene seconds. */
    completedSeconds(): number;
    /** Current original-producer observation, absent before a completed draw. */
    readFrame(): Omit<ICompletedFrame, "control"> | undefined;
    /** Original draw; must throw if it refuses the requested state. */
    produce(seconds: number): void;
    /** Publish a newly supplied producer observation at these seconds. */
    publish(frame: Omit<ICompletedFrame, "control">, seconds: number): void;
  }

  /** Frame controller inputs and the borrowed mount collaborators. */
  export interface IFrameControlRequest {
    /** Use the mount's native camera. */
    camera: THREE.Camera;
    /** Actual completed scene time, in seconds. */
    currentSeconds(): number;
    /** Refuse operations after the mounted owner has stopped. */
    assertActive(): void;
    /** Rebase the mount clock before a restored draw or resumed tick. */
    rebase(seconds: number): void;
    /** Complete an original draw at these authoritative scene seconds. */
    redraw(seconds: number): void;
    /** Pause the source. Its release resumes on true and retires on false. */
    freezeCompleted?(): (resume: boolean) => void;
  }

  /** Frame operations and the state controller returned by frame control. */
  export interface IFrameControl {
    /** The state controller to publish with each completed frame. */
    control: NonNullable<ICompletedFrame["control"]>;
    /** Run one ordinary producer frame unless frozen. */
    frame(produce: () => void): void;
    /** Close the controller and retire a held producer without resuming it. */
    dispose(): void;
  }

  /** Track committed display time independently of active requests. */
  export function createClock(): AutoMovieViewerDisplay.IClock {
    return createDisplayClock();
  }

  /** Copy completed pixels and save them asynchronously with bounded work. */
  export function createSave(
    props: AutoMovieViewerDisplay.ISaveRequest,
  ): AutoMovieViewerDisplay.IPublication {
    return saveDisplayFrame(props);
  }

  /** Create controls for mounted frame playback, restoration and freezing. */
  export function createFrameControl(
    options: AutoMovieViewerDisplay.IFrameControlRequest,
  ): AutoMovieViewerDisplay.IFrameControl {
    return controlDisplayFrame(options);
  }

  /** Notify an opted-in canvas that the original producer completed a frame. */
  export function publishCompletedFrame(
    request: AutoMovieViewerDisplay.IPublishCompletedFrameRequest,
  ): void {
    return publishDisplayFrame(request);
  }

  /** Validate and perform an original synchronous redraw at one scene time. */
  export function redrawCompletedFrame(
    request: AutoMovieViewerDisplay.IRedrawCompletedFrameRequest,
  ): void {
    return redrawDisplayFrame(request);
  }

  /**
   * Snapshot the native camera for transfer.
   *
   * Transforms and lens values use the camera's local coordinates.
   */
  export interface ICameraStateSnapshot {
    /** Restore requires the same native camera class. */
    type: string;

    /** Local translation in metres. */
    position: THREE.Vector3Tuple;

    /** Local orientation copied without normalization. */
    quaternion: THREE.QuaternionTuple;

    /** Nonzero dimensionless local axis scales. */
    scale: THREE.Vector3Tuple;

    /** Nonzero camera-up vector used by controls. */
    up: THREE.Vector3Tuple;

    /** Native 32-bit layer bitmask. */
    layers: number;

    /** Column-major projection values checked against the restored lens. */
    projection: THREE.Matrix4Tuple;

    /** Full-raster view offset and enabled flag. */
    view: THREE.PerspectiveCamera["view"];

    /**
     * Native lens scalars: degree fov, metre clip/focus, millimetre film
     * fields.
     */
    lens: ICameraLens;
  }

  /** Native lens settings used when restoring the projection. */
  export type ICameraLens = IPerspectiveCameraLens | IOrthographicCameraLens;

  /** Native perspective lens settings. */
  export interface IPerspectiveCameraLens {
    /** Discriminates a perspective lens. */
    kind: "perspective";

    /** Vertical field of view, degrees. */
    fov: number;

    /** Frustum aspect ratio, width over height. */
    aspect: number;

    /** Near clip distance, metres. */
    near: number;

    /** Far clip distance, metres. */
    far: number;

    /** Zoom factor; 1 keeps the field of view. */
    zoom: number;

    /** Film width, millimetres. */
    filmGauge: number;

    /** Horizontal film offset, millimetres. */
    filmOffset: number;

    /** Focus distance, metres. */
    focus: number;
  }

  /** Native orthographic lens settings, in metres except zoom. */
  export interface IOrthographicCameraLens {
    /** Discriminates an orthographic lens. */
    kind: "orthographic";

    /** Left frustum plane. */
    left: number;

    /** Right frustum plane. */
    right: number;

    /** Top frustum plane. */
    top: number;

    /** Bottom frustum plane. */
    bottom: number;

    /** Near clip distance. */
    near: number;

    /** Far clip distance. */
    far: number;

    /** Zoom factor; 1 keeps the frustum. */
    zoom: number;
  }

  /** Camera and time captured for a completed view. */
  export interface IFrameTransfer {
    /** The camera state of the completed view. */
    camera: ICameraStateSnapshot;

    /** Scene seconds of the completed view, finite and nonnegative. */
    elapsedSeconds: number;
  }

  /**
   * Record the original producer's completed draw.
   *
   * Read synchronously at completion. Composite layer observations belong in
   * `facts` and application state belongs to its controller.
   */
  export interface ICompletedFrame {
    /** The camera the frame was drawn through. */
    camera: THREE.Camera;

    /** The scene the frame drew. */
    scene: THREE.Scene;

    /** Pass or composite actually drawn. */
    pass: string;

    /**
     * Scene seconds supplied by the producer's clock.
     *
     * Idle requests and guide redraws keep the last completed time.
     */
    elapsedSeconds?: number;

    /** Additional actual frame facts supplied by a handled-composite owner. */
    facts?: object;

    /** Require an application transaction before admission. */
    requiresApplication?: boolean;

    /**
     * True on an explicit redraw or a changed view.
     *
     * False marks an observable idle draw. Omit to save eagerly. Update display
     * facts when the application document changes in either case.
     */
    changed?: boolean;

    /** Only this application controller may serialize its state. */
    control?: ICompletedFrameControl;
  }

  /** The control object of {@link ICompletedFrame}. */
  export type ICompletedFrameControl = {
    /** Capture application-owned state corresponding to the live completed view. */
    capture: () => IFrameTransfer;

    /** Restore a state this controller captured. */
    restore: (state: IFrameTransfer) => void;

    /** Synchronously redraw through the original producer or report failure. */
    redraw?: () => void;

    /**
     * Hold animation while retaining the completed view. Nested leases release
     * independently; only the last normal release resumes the owning clock.
     * Explicit redraw/restoration remains available during the hold.
     */
    freeze?: () => () => void;
  };

  /**
   * Observations from a completed interactive display.
   *
   * Keep application identity and requested values separate from observations.
   */
  export interface IDisplayMetadata {
    /** Actual loaded application source identity. */
    revision: string;

    /** Native device reported by the completed producer. */
    renderer: string;

    /** Application-owned displayed document, model, pass and view identity. */
    address: object;

    /** Actual camera pose and projection sampled at completion. */
    camera: object;

    /** Separately identified requests or other application-owned facts. */
    [key: string]: unknown;
  }

  /** Camera state capture and restoration through its native lens and transform. */
  export interface ICameraState {
    /** Capture supported camera state. */
    capture(): ICameraStateSnapshot;
    /** Restore a compatible snapshot without mutating on refusal. */
    restore(state: ICameraStateSnapshot): void;
  }

  /** Camera supplied to its native transfer owner. */
  export interface ICameraStateRequest {
    /** Detached auto-updating perspective or orthographic camera. */
    camera: THREE.Camera;
  }

  /** Renderer and perspective camera whose viewport are synchronized. */
  export interface IViewportResizeRequest {
    /** Renderer whose drawing buffer is resized. */
    renderer: Pick<
      THREE.WebGLRenderer,
      "getSize" | "getPixelRatio" | "setDrawingBufferSize"
    >;
    /** Perspective camera whose aspect follows the CSS dimensions. */
    camera: THREE.PerspectiveCamera;
  }

  /** Canvas style and CSS dimensions for a capture host. */
  export interface IApplyCaptureCanvasSizeRequest {
    /** Canvas-like object whose CSS dimensions are set. */
    canvas: IApplyCaptureCanvasSizeRequestCanvas;
    /** CSS width in pixels. */
    width: number;
    /** CSS height in pixels. */
    height: number;
  }

  /** The canvas object of {@link IApplyCaptureCanvasSizeRequest}. */
  export type IApplyCaptureCanvasSizeRequestCanvas = {
    /** The CSS width and height the request sets. */
    style: Pick<HTMLCanvasElement["style"], "width" | "height">;
  };

  /** Prepare a viewport synchronizer that reports raster or projection changes. */
  export function createViewportResize(
    request: AutoMovieViewerDisplay.IViewportResizeRequest,
  ): ReturnType<typeof createViewportResizeInternal> {
    return createViewportResizeInternal(request);
  }

  /** Apply CSS dimensions only when both are positive. */
  export function applyCaptureCanvasSize(
    request: AutoMovieViewerDisplay.IApplyCaptureCanvasSizeRequest,
  ): void {
    return applyCaptureCanvasSizeInternal(request);
  }
}
