import type {
  IAutoMovieCameraInspection,
  IAutoMovieCameraError,
  IAutoMovieEnvironment,
  IAutoMovieInspectionCamera,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionCameraRecordError,
  IAutoMovieNearSurfaceError,
  IAutoMovieFrameEdgeError,
  IAutoMoviePlacedPixelsError,
  IAutoMovieInspectionView,
  IAutoMovieSubjectBox,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";
import type {
  Camera,
  Matrix4,
  Mesh,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  Scene,
} from "three";

import type { IAutoMovieRenderDrawScene } from "../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderDrawView } from "../draw/IAutoMovieRenderDrawView";
import type { IAutoMovieRenderFilm } from "../film/IAutoMovieRenderFilm";
import { createInspectionProjectionKey } from "../internal/camera-inspection/createInspectionProjectionKey";
import { createRecordedInspectionProjectionKey } from "../internal/camera-inspection/createRecordedInspectionProjectionKey";
import { decodeRecordedInspectionCamera } from "../internal/camera-inspection/decodeRecordedInspectionCamera";
import { measureInspectionFrameEdgeSurface } from "../internal/camera-inspection/measureInspectionFrameEdgeSurface";
import { measureInspectionNearSurface } from "../internal/camera-inspection/measureInspectionNearSurface";
import { measurePlacedInspectionPixels } from "../internal/camera-inspection/measurePlacedInspectionPixels";
import { observeInspectionCamera } from "../internal/camera-inspection/observeInspectionCamera";
import { observePlacedInspectionCamera } from "../internal/camera-inspection/observePlacedInspectionCamera";
import { planInspectionStationViews } from "../internal/camera-inspection/planInspectionStationViews";
import { prepareInspectionCameraViewResolver } from "../internal/camera-inspection/prepareInspectionCameraViewResolver";
import { precheckCamera } from "../internal/camera-inspection/precheckCamera";
import { precheckFilmCamera } from "../internal/camera-inspection/precheckFilmCamera";
import type { ICameraThreeRuntime } from "../internal/camera-inspection/ICameraThreeRuntime";
import { resolveInspectionCameraView } from "../internal/camera-inspection/resolveInspectionCameraView";
import type { IAutoMovieRenderViewerSubjectBounds } from "./IAutoMovieRenderViewerSubjectBounds";

/** Public operations for Auto Movie Render Inspection Camera. */
export namespace AutoMovieRenderInspectionCamera {
  /** Named input and result contracts for resolving one inspection view. */
  /** Inputs used to resolve an inspection camera and its record. */
  export interface IResolveViewProps {
    /** The view, as `parseInspectionView` read it. */
    view: IAutoMovieInspectionView;
    /** The view's text, kept in the record. */
    text: string;
    /** World box a fitted view frames, or null when nothing is drawn. */
    bounds: IAutoMovieRenderViewerSubjectBounds | null;
    /**
     * The subject's delivery camera: the film view itself, and the field of
     * view and clips the other views take.
     */
    camera: PerspectiveCamera;
    /** The subject's own views by name, each placing a camera at a second. */
    views?: Readonly<
      Record<string, (seconds: number) => IAutoMovieRenderDrawView>
    >;
    /** The film second drawn. */
    seconds: number;
    /** Picture width, pixels. */
    width: number;
    /** Picture height, pixels. */
    height: number;
  }

  /** Resolved camera and its serializable inspection camera record. */
  export interface IResolveViewResult {
    /** Resolved camera used to draw the inspection view. */
    camera: PerspectiveCamera | OrthographicCamera;
    /** Serializable camera and view record for the inspection result. */
    record: IAutoMovieInspectionCamera;
  }
  /** Named public input and result contracts for near-clip measurement. */
  /** The delivery camera and a required subject's admitted meshes. */
  export interface INearClipProps {
    /**
     * Delivery camera with its world matrices and projection, crop included,
     * already current.
     */
    camera: Camera;
    /**
     * Meshes from listCameraSubjectMeshes with current world matrices and
     * poses, or undefined when it refused the subject.
     */
    meshes: readonly Mesh[] | undefined;
    /**
     * Optional independently certified world envelope of the whole placed
     * subject, metres.
     */
    bounds?: IAutoMovieSubjectBox;
    /** Largest number of drawn triangles this call may examine. */
    triangleBudget: number;
  }

  /** A near-clip check that found no surface in front of the near plane. */
  export interface INearClipClear {
    /** Discriminator of a clear check. */
    type: "clear";
    /** Drawn triangles examined. */
    triangles: number;
  }

  /** A near-clip check that found a clipped surface, with its witness. */
  export interface INearClipClipped {
    /** Discriminator of a clipped check. */
    type: "clipped";
    /** Drawn triangles examined. */
    triangles: number;
    /** Deepest intrusion in front of the near plane, world metres. */
    depth: number;
    /** World surface point of that intrusion, metres. */
    point: IAutoMovieVector3;
    /**
     * World point on the near plane at the same delivered pixel, metres, where
     * the cut shows in the frame.
     */
    cut: IAutoMovieVector3;
    /**
     * Whether the reported intrusion lies on an opaque stock surface; false
     * means the cut part may be invisible anyway.
     */
    opaque: boolean;
  }

  /** Named public input and result contracts for original-camera observation. */
  /** The delivered camera and one source-resolved requirement, after placement. */
  export interface IObserveProps {
    /** Original displayed scene, before inspection overlays are installed. */
    scene: Scene;
    /** Output camera with delivery aspect and crop already applied. */
    camera: Camera;
    /** Resolved displayed root of the required subject, when available. */
    target: Object3D | undefined;
    /**
     * Optional independently certified full world envelope of the placed
     * subject.
     */
    targetBounds?: IAutoMovieSubjectBox;
    /** Source-authored maximum pixel-occlusion ratio. */
    maxOcclusionRatio?: number;
    /** Maximum total triangles admitted to the optional, nine-ray witness pass. */
    triangleBudget?: number;
    /**
     * Matching exact pixel observations, when a capture or delivery audit
     * obtained them.
     */
    pixels?: IAutoMovieCameraInspection.IPixels;
  }

  /** Named public input and result contracts for placed-camera observation. */
  /** A source requirement active in the placed sample. */
  export interface IObservePlacedRequirement {
    /** Stable path of the authored subject within its source scope. */
    readonly path: string;
    /** Source-resolved displayed object, absent when resolution failed. */
    readonly target: Object3D | undefined;
    /**
     * Authored maximum fraction, inclusive, when the source requires pixel
     * coverage.
     */
    readonly maxOcclusionRatio?: number;
    /** Optional certified envelope of the whole posed subject in world metres. */
    readonly targetBounds?: IAutoMovieSubjectBox;

    /** Minimum projected height as a fraction of the frame for a planned shot scale. */
    readonly minScreenHeight?: number;

    /** Headless check clearance at each edge, from zero to half the frame size. */
    readonly minScreenMargin?: number;
  }

  /** Settled sample and its active source requirements. */
  export interface IObservePlacedProps {
    /**
     * Settled original scene and delivery projection, before inspection
     * effects.
     */
    sample: IAutoMovieRenderDrawScene.IPlacedSample;
    /** Source-owned requirements active at this sample's exact time. */
    targets: readonly IObservePlacedRequirement[];
    /**
     * Source-authored limit on near non-subject surfaces, which makes the
     * frame's `camera-near-surface` check required and a breach an error.
     * Absent, the check runs at 1 m and half the frame as a warning.
     */
    nearSurface?: INearSurfaceLimit;
  }

  /** A limit on how much of a frame near non-subject surfaces may cover. */
  export interface INearSurfaceLimit {
    /** Depth along the view axis below which a surface is near, metres. */
    readonly distance: number;
    /**
     * Largest fraction of the frame near surfaces may cover, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    readonly maxCoverage: number;
  }

  /** A delivered frame and what its near-surface measure leaves out. */
  export interface INearSurfaceProps {
    /** Settled original scene, before inspection overlays are installed. */
    scene: Scene;
    /** Delivery camera with its crop, aspect and world transform current. */
    camera: Camera;
    /** Roots of the subjects whose surfaces never count as near. */
    subjects: readonly Object3D[];
    /** Depth along the view axis below which a surface is near, metres. */
    distance: number;
    /** Most triangles of near meshes the measure may read. */
    triangleBudget: number;
  }

  /** How much of a frame near non-subject surfaces cover, and which. */
  export interface INearSurface {
    /** Rays cast, each standing for an equal share of the frame. */
    rays: number;
    /**
     * Fraction of the frame whose first opaque surface is near, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    fraction: number;
    /** Triangles of near meshes read. */
    triangles: number;
    /**
     * Paths of instanced or batched meshes and GPU-displaced materials whose
     * world box reaches inside the distance, which the CPU cannot read and
     * `fraction` therefore leaves out, in scene order.
     */
    skipped: string[];
    /** Each near node, largest share first and then by path. */
    nodes: INearSurfaceNode[];
  }

  /** One near node's share of a frame. */
  export interface INearSurfaceNode {
    /** Inspection path of the near mesh. */
    path: string;
    /**
     * Fraction of the frame it covers, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    fraction: number;
    /** Its smallest depth among the rays it took, metres. */
    depth: number;
    /** World point at that depth, metres. */
    point: IAutoMovieVector3;
  }

  /**
   * Estimate near non-subject coverage using a 24 by 24 ray grid.
   *
   * Use the first opaque drawn surface in view-axis depth. Exclude subject
   * roots. Report unreadable instanced, batched or GPU-displaced meshes within
   * the distance.
   *
   * @param props The frame, its subjects, the distance and the budget.
   * @returns The near fraction and each near node, or the budget it exceeded.
   */
  export function measureNearSurface(
    props: AutoMovieRenderInspectionCamera.INearSurfaceProps,
  ): IAutoMovieResult<INearSurface, IAutoMovieNearSurfaceError, null> {
    return measureInspectionNearSurface(props);
  }

  /** Independent diagnostic rows emitted by placed camera observation. */
  export type IObservePlacedResult = Pick<
    IAutoMovieInspectionDiagnostics,
    "findings" | "coverage"
  >;

  /** Isolated and visible pixel counts in one native sharp observation. */
  export interface IMeasuredPlacedPixels {
    /** Whole delivery pixels occupied by the target alone and behind occluders. */
    readonly pixels: IAutoMovieCameraInspection.IPixels;

    /** Number of masks drawn. A box outside the raster needs none. */
    readonly passes: 0 | 1 | 2;
  }

  /** Observes required-subject framing from the original delivered projection. */
  export function observe(
    props: AutoMovieRenderInspectionCamera.IObserveProps,
  ): IAutoMovieCameraInspection.IResult {
    return observeInspectionCamera(props);
  }

  /** Stock Three constructors used by the framing and ray witnesses. */
  export type IThreeRuntime = ICameraThreeRuntime;

  /** Cadence and triangle budget of a CPU-only visibility pre-check. */
  export interface IPrecheckOptions {
    /** Samples per film second, with at least one at each shot's start. */
    rate?: number;

    /** Optional largest number of triangles admitted per required-subject check. */
    triangleBudget?: number;

    /** Stock Three namespace used by a film whose Three installation is separate from the renderer's. */
    three?: IThreeRuntime;
  }

  /** A settled scene and the targets the camera should show. */
  export interface IPrecheckSample {
    scene: Scene;
    camera: Camera;
    targets: readonly IObservePlacedRequirement[];
  }

  /** A shot occurrence placed on the film clock. */
  export interface IPrecheckShot {
    id: string;
    from: number;
    to: number;
    sample: (filmTime: number) => IPrecheckSample | Promise<IPrecheckSample>;
  }

  /** The independently observed evidence for a target at one sample. */
  export interface IPrecheckObservation {
    shot: string;
    subject: string;
    filmTime: number;
    result: IAutoMovieCameraInspection.IResult;
    screenBox?: IAutoMovieCameraError.IScreenBox;
  }

  /** Every sampled camera observation, including unavailable evidence. */
  export interface IPrecheckReport {
    observations: IPrecheckObservation[];
  }

  /** Sample authored shots for sparse visibility and framing, without WebGL. */
  export function precheck(
    props: IPrecheckOptions & { shots: readonly IPrecheckShot[] },
  ): Promise<IAutoMovieResult<IPrecheckReport, IAutoMovieCameraError>> {
    return precheckCamera(props);
  }

  /**
   * Mount and sample a film's delivery camera without starting a browser.
   * The active `inspectionCamera` requirements take precedence. Without that
   * reader the check observes displayed human performance paths, registered
   * polygon cast, or displayed physical bodies when neither identifies a cast.
   */
  export function precheckFilm<Source>(
    name: string,
    film: IAutoMovieRenderFilm<Source>,
    options?: IPrecheckOptions,
  ): Promise<IAutoMovieResult<IPrecheckReport, IAutoMovieCameraError>> {
    return precheckFilmCamera(name, film, options);
  }

  /**
   * Check active source camera requirements on the delivery camera.
   *
   * Viewer budgets can defer checks. Capture and delivery also audit authored
   * pixel coverage. A side cut is a warning. Near-surface coverage defaults to
   * half the frame at 1 metre as a warning. An authored limit makes it required.
   * Unreadable meshes make that coverage unsupported.
   *
   * @param props The placed sample and the requirements active at its time.
   * @returns Findings and one coverage row per check and requirement.
   */
  export function observePlaced(
    props: AutoMovieRenderInspectionCamera.IObservePlacedProps,
  ): AutoMovieRenderInspectionCamera.IObservePlacedResult {
    return observePlacedInspectionCamera(props);
  }

  /**
   * Measure isolated and visible delivery pixels at the settled sample.
   *
   * Supply the native renderer and a unique semantic root. Refuse when opaque
   * depth ranges overlap and their image order cannot be established.
   *
   * @param sample Original placed scene, projection, raster and host mode.
   * @param target The semantic root of the required drawable.
   * @returns Measured native pixels or the reason the host could not establish
   *   them.
   */
  export function measurePlacedPixels(
    sample: IAutoMovieRenderDrawScene.IPlacedSample,
    target: Object3D | undefined,
  ): IAutoMovieResult<IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
    return measurePlacedInspectionPixels(sample, target);
  }

  /** Frame-edge input and outcome types shared by the camera evaluator. */
  /** The delivery camera and a required subject's bounds and admitted meshes. */
  export interface IFrameEdgeProps {
    /**
     * Delivery camera with its world matrices and projection, crop included,
     * already current.
     */
    camera: Camera;
    /**
     * Meshes from listCameraSubjectMeshes with current world matrices and
     * poses, or undefined when it refused the subject.
     */
    meshes: readonly Mesh[] | undefined;
    /**
     * Optional independently certified world envelope of the whole placed
     * subject, metres. It replaces the mesh box for the side test.
     */
    bounds?: IAutoMovieSubjectBox;
    /** Largest number of drawn triangles the surface check may examine. */
    triangleBudget: number;
  }

  /** A side of the delivered frame. */
  export type IAutoMovieRenderInspectionFrameEdgeSide =
    | "left"
    | "right"
    | "bottom"
    | "top";

  /** One side plane the subject's bounds cross. */
  export interface IFrameEdgeCrossing {
    /** The crossed side. */
    side: IAutoMovieRenderInspectionFrameEdgeSide;
    /**
     * How far the bounds beyond the near plane reach past this edge, in
     * normalized device units; absent when only the part before the near plane
     * crosses.
     */
    extent?: number;
  }

  /** A frame-edge check whose bounds lie inside every side. */
  export interface IFrameEdgeInside {
    /** Discriminator of bounds inside the frame. */
    type: "inside";
  }

  /** A frame-edge check whose bounds cross some side. */
  export interface IFrameEdgeCrossed {
    /** Discriminator of bounds crossing the frame. */
    type: "crossed";
    /** Crossed sides in right, left, bottom, top order. */
    crossings: IFrameEdgeCrossing[];
    /** The surface check of the cut, or clear when no crossing has extent. */
    surface: IAutoMovieResult<IFrameEdgeSurfaceClear | IFrameEdgeSurfaceCut, IAutoMovieFrameEdgeError, null>;
  }

  /** Inputs for one required subject's camera frame-edge surface check. */
  export interface IFrameEdgeSurfaceProps {
    /** Admitted meshes with current world matrices and poses. */
    meshes: readonly Mesh[];
    /** Four normalized inward side planes of the delivery frustum. */
    sides: readonly Plane[];
    /** Normalized inward near plane of the delivery frustum. */
    near: Plane;
    /** World-to-clip matrix with crop and aspect included. */
    projection: Matrix4;
    /** Largest number of drawn triangles this call may examine. */
    triangleBudget: number;
  }
  /** The drawn surface beyond the near plane stays within the frame. */
  export interface IFrameEdgeSurfaceClear {
    /** Every examined triangle stays inside all four side planes. */
    type: "clear";

    /** Drawn triangles examined. */
    triangles: number;
  }

  /** Some drawn surface beyond the near plane crosses a frame edge. */
  export interface IFrameEdgeSurfaceCut {
    /** At least one drawn triangle reaches outside a side plane. */
    type: "cut";

    /** Drawn triangles examined. */
    triangles: number;

    /** Whether a cut vertex lies on an opaque stock surface. */
    opaque: boolean;

    /**
     * Projected surface area inside the frame, as a share in [0, 1]. Absent
     * when the surface projects to no area.
     *
     * @minimum 0
     * @maximum 1
     */
    fraction?: number;
  }
  /**
   * Check the required subject's drawn surface against the frustum sides.
   *
   * Respect the caller's triangle budget.
   *
   * @param props Admitted meshes, the delivery frustum planes and projection,
   *   and the triangle budget.
   * @returns The cut, clear, over-budget or unmeasured outcome.
   */
  export function measureFrameEdgeSurface(
    props: IFrameEdgeSurfaceProps,
  ): IAutoMovieResult<IFrameEdgeSurfaceClear | IFrameEdgeSurfaceCut, IAutoMovieFrameEdgeError, null> {
    return measureInspectionFrameEdgeSurface(props);
  }

  /**
   * Resolve an inspection camera and its replay record.
   *
   * Reuse the source camera for `film`. Subject views take precedence over named
   * viewpoints. Named viewpoints fit the measured bounds. A fixed scale gives
   * an orthographic view in metres per pixel.
   *
   * Refuse nonpositive rasters, unknown views and fitted views without bounds.
   * Subject views cannot be made orthographic, followed or focused.
   */
  export function resolveView(
    props: AutoMovieRenderInspectionCamera.IResolveViewProps,
  ): AutoMovieRenderInspectionCamera.IResolveViewResult {
    return resolveInspectionCameraView(props);
  }

  /**
   * Reuse one inspection camera per projection type.
   *
   * Use a resolver per drawing purpose and consume its mutable camera before the
   * next resolution. The film view keeps the source camera.
   */
  export function createViewResolver(): typeof resolveView {
    return prepareInspectionCameraViewResolver();
  }

  /**
   * Build fixed views named `station/<space id>/<station id>` in key order.
   *
   * Omit stations without a pose. Refuse illegal or duplicate names. Merge the
   * result before production views when their names should take precedence.
   *
   * @param environment The composed environment whose buildings and staged set
   *   are inspected.
   * @returns The station views by key, for {@link IResolveViewProps.views}.
   * @throws {Error} Naming the space and station, when a key is not a legal
   *   inspection view name because the space id holds `@`, `:`, `;`, `,` or
   *   whitespace, or when two buildings owe one key because they share a space
   *   id.
   */
  export function stationViews(
    environment: IAutoMovieEnvironment,
  ): Readonly<Record<string, (seconds: number) => IAutoMovieRenderDrawView>> {
    return planInspectionStationViews(environment);
  }

  /**
   * Key raster dimensions, applied camera matrices and layer mask.
   *
   * Return null when no projection identity was recorded.
   *
   * @param identity A camera record's `projectionIdentity`, absent when its
   *   view or projection matrix was singular.
   * @returns The canonical key, or null when the record has no identity.
   */
  export function projectionKey(
    identity: IAutoMovieInspectionCamera.IProjectionIdentity | undefined,
  ): string | null {
    return createInspectionProjectionKey(identity);
  }

  /**
   * Read a stored camera using the record grammar.
   *
   * Require a field of view for perspective or a scale for orthographic.
   * Report malformed JSON at the input root or collect invalid fields by their
   * record paths. An older record may omit its projection identity.
   *
   * @param text A drawn cell's recorded `camera`.
   * @returns The decoded camera or the errors that prevented replay.
   */
  export function decodeRecorded(
    text: string,
  ): IAutoMovieResult<IAutoMovieInspectionCamera, IAutoMovieInspectionCameraRecordError, null> {
    return decodeRecordedInspectionCamera(text);
  }

  /**
   * Key a recorded camera's exact projection.
   *
   * Return null for missing or unreadable camera text or absent projection identity.
   *
   * @param camera A drawn cell's recorded `camera`, or null when the row
   *   records none.
   * @returns The canonical key, or null when the row records no camera, its
   *   text is not a camera, or the camera predates its projection identity.
   */
  export function recordedProjectionKey(camera: string | null): string | null {
    return createRecordedInspectionProjectionKey(camera);
  }
}
