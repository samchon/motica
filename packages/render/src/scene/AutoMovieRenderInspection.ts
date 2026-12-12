import type {
  AutoMovieInspectionDepthPreset,
  AutoMovieInspectionPosePreset,
  AutoMovieInspectionShade,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionFocus,
  IAutoMovieInspectionLabelPlacement,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionPickPoint,
  IAutoMovieInspectionTrail,
  IAutoMovieMark,
  IAutoMovieObservedRenderResult,
  IAutoMoviePlanInspectionTrailTimesProps,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieSceneCollision,
  IAutoMovieSectionPlane,
  IAutoMovieSweptCapsuleCollision,
  IAutoMovieVector3,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IPlaceInspectionLabelsProps } from "../internal/inspection-identity/IPlaceInspectionLabelsProps";
import { applyInspectionSection } from "../internal/inspection-identity/applyInspectionSection";
import { applyInspectionShade } from "../internal/inspection-identity/applyInspectionShade";
import { applyRenderInspection } from "../internal/inspection-identity/applyRenderInspection";
import { focusRenderInspection } from "../internal/inspection-identity/focusRenderInspection";
import { markInspectionTrails } from "../internal/inspection-identity/markInspectionTrails";
import { observePlacedScene as observePlacedSceneImplementation } from "../internal/inspection-identity/observePlacedScene";
import { observePlacedSceneCollisionMotion as observePlacedSceneCollisionMotionImplementation } from "../internal/inspection-identity/observePlacedSceneCollisionMotion";
import { observePlacedSceneCollisions as observePlacedSceneCollisionsImplementation } from "../internal/inspection-identity/observePlacedSceneCollisions";
import { observeRendererFrame as observeCompletedRendererFrame } from "../internal/inspection-identity/observeRendererFrame";
import { pickRenderInspection } from "../internal/inspection-identity/pickRenderInspection";
import { placeInspectionLabels } from "../internal/inspection-identity/placeInspectionLabels";
import { planInspectionTrailTimes } from "../internal/inspection-identity/planInspectionTrailTimes";
import { prepareShadeDrawImplementation } from "../internal/render-modes/prepareShadeDrawImplementation";
import { readInspectionTrailSamples } from "../internal/inspection-identity/readInspectionTrailSamples";
import { selectPlacedChecks as selectPlacedChecksImplementation } from "../internal/inspection-identity/selectPlacedChecks";
import type { AutoMovieRenderInspectionGeometry } from "./AutoMovieRenderInspectionGeometry";
import type { IAutoMovieRenderApplyInspectionProps } from "./IAutoMovieRenderApplyInspectionProps";
import type { IAutoMovieRenderInspectionHandle } from "./IAutoMovieRenderInspectionHandle";
import type { IAutoMovieRenderInspectionPath } from "./IAutoMovieRenderInspectionPath";
import type { IAutoMovieRenderObservePlacedSceneCheck } from "./IAutoMovieRenderObservePlacedSceneCheck";
import type { IAutoMovieRenderObservePlacedSceneProps } from "./IAutoMovieRenderObservePlacedSceneProps";
import type { IAutoMovieRenderObservePlacedSceneResult } from "./IAutoMovieRenderObservePlacedSceneResult";
import type { IAutoMovieRenderSectionRenderer } from "./IAutoMovieRenderSectionRenderer";
import type { IAutoMovieRenderSelectPlacedChecksProps } from "./IAutoMovieRenderSelectPlacedChecksProps";
import type { IAutoMovieRenderViewerSubjectBounds } from "./IAutoMovieRenderViewerSubjectBounds";
import type { IAutoMovieRendererFrameCounters } from "./IAutoMovieRendererFrameCounters";

/** Public operations for Auto Movie Render Inspection. */
export namespace AutoMovieRenderInspection {
  /** Props for observing renderer-confirmed work from one complete frame. */
  export interface IObserveRendererFrameProps<Output> {
    /** Renderer submission counters for the drawn frame. */
    renderer: IAutoMovieRendererFrameCounters;
    /** Draw one complete frame. */
    draw: () => Output;
  }

  /**
   * Count calls and triangles submitted across one complete frame.
   *
   * Accumulate renderer counters across all draws, including transition passes.
   * Leave unobservable work dimensions null.
   */
  export function observeRendererFrame<Output>(
    props: IObserveRendererFrameProps<Output>,
  ): IAutoMovieObservedRenderResult<Output> {
    return observeCompletedRendererFrame(props);
  }
  /** Named input contract for applying a clipping section to a scene. */
  /** Scene, renderer and clipping plane for the inspection section. */
  export interface IApplySectionProps {
    /** Scene whose drawn materials receive the section plane. */
    scene: THREE.Scene;
    /** Renderer whose local clipping switch is borrowed. */
    renderer: IAutoMovieRenderSectionRenderer;
    /** Half-space removed from the scene. */
    section: IAutoMovieSectionPlane;
  }
  /** Named input and result contracts for applying an inspection shade. */
  /** Scene and shade to apply to its materials. */
  export interface IApplyShadeProps {
    /** Scene whose materials are shaded. */
    scene: THREE.Scene;
    /** Inspection shade to apply. */
    shade: AutoMovieInspectionShade;
    /** The depth pass's normalization when `shade` is `depth`. */
    depth?: AutoMovieInspectionDepthPreset;
    /** What the pose pass draws when `shade` is `pose`. */
    pose?: AutoMovieInspectionPosePreset;
  }
  /** Controls for updating the shade and restoring the scene. */
  export interface IApplyShadeResult {
    /** Bring the shade up to date before drawing. */
    update: () => void;
    /** Restore the scene's original materials. */
    restore: () => void;
  }
  /** Cut drawn scene materials and return a restoration callback. */
  export function applySection(
    props: AutoMovieRenderInspection.IApplySectionProps,
  ): () => void {
    return applyInspectionSection(props);
  }
  /** Apply a named inspection shade and return update and restore operations. */
  export function applyShade(props: IApplyShadeProps): IApplyShadeResult {
    return applyInspectionShade(props);
  }
  /** Named input contract for drawing one shaded frame. */
  /** One shaded frame's draw inputs, at the output raster. */
  export interface IDrawShadeProps {
    /** The renderer drawing the frame. */
    renderer: THREE.WebGLRenderer;
    /** True when the renderer is a real WebGL renderer driving render targets. */
    webgl: boolean;
    /** The scene the inspection shade is applied to. */
    scene: THREE.Scene;
    /** The camera drawing the frame. */
    camera: THREE.Camera;
    /** The shade in force. */
    shade: AutoMovieInspectionShade;
    /** The depth pass's normalization when `shade` is `depth`. */
    depth: AutoMovieInspectionDepthPreset;
    /** What the pose pass draws when `shade` is `pose`. */
    pose: AutoMovieInspectionPosePreset;
    /** The output raster width in pixels. */
    width: number;
    /** The output raster height in pixels. */
    height: number;
  }
  /** A reusable shade-draw pipeline; `dispose` releases its GPU resources. */
  export interface IPreparedShadeDraw {
    /** Draw one shaded frame. */
    draw(props: IDrawShadeProps): void;
    /** Release the pipeline's GPU resources, once. */
    dispose(): void;
  }
  /**
   * Open the pipeline a host draws shaded frames through: `relative` depth
   * and `coco18` pose need per-frame GPU work beyond the materials, and the
   * pipeline owns it; every other shade is a plain render of the scene.
   */
  export function prepareShadeDraw(): IPreparedShadeDraw {
    return prepareShadeDrawImplementation();
  }
  /** Named input contract for the focus operation. */
  /** A mark and the object whose frame it belongs to, when anchored. */
  export interface IFocusMark {
    /** Inspection mark to frame or highlight. */
    mark: IAutoMovieMark;
    /** Scene-space point used to anchor the mark. */
    anchor: THREE.Object3D | null;
  }

  /** What to frame and the drawn geometry from which its bounds are measured. */
  export interface IFocusProps {
    /** What to frame. */
    focus: IAutoMovieInspectionFocus;
    /** The drawn, selected objects. */
    objects: readonly IAutoMovieRenderInspectionPath[];
    /** The drawn marks with the objects their frames belong to. */
    marks: readonly IFocusMark[];
  }
  /**
   * Measure one world box for the focused paths or flagged marks.
   *
   * Refuse a pattern with no drawn match or flagged focus without a flagged mark.
   */
  export function focus(
    props: AutoMovieRenderInspection.IFocusProps,
  ): IAutoMovieRenderViewerSubjectBounds {
    return focusRenderInspection(props);
  }
  /** Operations for production policy active on a placed scene. */
  /** Named inputs for checking collisions between consecutive placed frames. */
  /** A collision layer readable at any placed instant. */
  export interface IPlacedSceneCollisionMotionLayer
    extends AutoMovieRenderInspectionGeometry.ILayer {
    /** Distinct layer identity, shared with placed-frame rows. */
    readonly id: string;
    /** Layer-local seconds at this instant. */
    readonly localSeconds: number;
    /** Whether delivery requires this layer's collision obligations. */
    readonly required?: boolean;
    /** Named permitted contact. */
    readonly allowances?: readonly IAutoMovieSceneCollision.IAllowance[];
    /** Role contact windows in film seconds, resolved to this layer's part paths. */
    readonly filmContactAllowances?: readonly IAutoMovieSceneCollision.IAllowance[];
  }

  /** Work the observation may spend. */
  export interface IPlacedSceneCollisionMotionLimits {
    /** Extra instants that may be placed, including the preceding one. */
    placements: number;
    /** Halvings of the span allowed for one pair. */
    depth: number;
    /** Broad pair visits and subsequent contact and witness comparisons. */
    comparisons: number;
    /** Posed vertices for exact skin bounds and witnesses. */
    posedVertices: number;
    /** Triangle visits spent on closed surfaces. */
    surfaceTriangles: number;
    /** Collected parts over every placed instant, when bounded. */
    parts?: number;
  }

  /** The span, placement, layers and limits of one motion observation. */
  export interface IPlacedSceneCollisionMotionProps {
    /** The drawn sample's clock. */
    readonly time: IAutoMovieInspectionDiagnostics.ITime;
    /** Film seconds of the preceding output instant. */
    readonly fromSeconds: number;
    /** Whether the span between the two instants has a physical path. */
    readonly continuous: boolean;
    /** Places the scene at a film second through the playback placement. */
    readonly place: (filmSeconds: number) => void;
    /** Collision layers of the placed scene at a film second. */
    readonly layers: (
      filmSeconds: number,
    ) => readonly IPlacedSceneCollisionMotionLayer[];
    /** The initialized convex contact query. */
    readonly geometry: Pick<
      IAutoMoviePreparePhysicalGeometry.IQueries,
      "contact"
    >;
    /** Work the observation may spend. */
    readonly limits: IPlacedSceneCollisionMotionLimits;
    /** Filled at return with the work spent. */
    readonly spent?: IPlacedSceneCollisionMotionLimits;
  }
  /** Named inputs and result for placed-scene collision observation. */
  /** Work one observation may spend, by kind. */
  export interface IPlacedSceneCollisionLimits {
    /** Group, region, part, shape and witness comparisons. */
    comparisons: number;
    /** Posed vertices for exact skin bounds and witnesses. */
    posedVertices: number;
    /** Triangle visits spent testing points against closed surfaces. */
    surfaceTriangles: number;
    /** Elementary motion intervals. */
    sweptCells: number;
    /** Collected parts, when bounded; a frame that runs out defers its layer. */
    parts?: number;
  }

  /** Source-certified motion cell between two named parts. */
  export interface IPlacedSceneCollisionSweptCell {
    /** The two part paths. */
    readonly paths: readonly [string, string];
    /** The Engine cell, without the depth the layer's windows decide. */
    readonly props: Omit<
      IAutoMovieSweptCapsuleCollision.IProps,
      "maxPenetration"
    >;
    /** Film seconds minus layer seconds. */
    readonly filmOffset: number;
  }

  /** One source-owned layer after placement and world-matrix update. */
  export interface IPlacedSceneCollisionLayer
    extends AutoMovieRenderInspectionGeometry.ILayer {
    /** Distinct layer identity, the first element of every coverage key. */
    id: string;
    /** Layer-local seconds of this placement. */
    localSeconds: number;
    /** The layer's shot path, when known. */
    shotPath?: string;
    /** Whether delivery requires every collision obligation of this layer. */
    required?: boolean;
    /** Named permitted contact for placed frames and motion cells. */
    allowances?: readonly IAutoMovieSceneCollision.IAllowance[];
    /** Role contact windows at film seconds, resolved to this layer's part paths. */
    filmContactAllowances?: readonly IAutoMovieSceneCollision.IAllowance[];
    /** Source-certified motion cells with permitted depth from allowances. */
    sweeps?: readonly IPlacedSceneCollisionSweptCell[];
  }

  /** The placed frame, layers, initialized contact query and work limits. */
  export interface IPlacedSceneCollisionProps {
    /** The sample clock. */
    time: IAutoMovieInspectionDiagnostics.ITime;
    /** The placed layers. */
    layers: readonly IPlacedSceneCollisionLayer[];
    /** The initialized convex contact query. */
    geometry: Pick<IAutoMoviePreparePhysicalGeometry.IQueries, "contact">;
    /** Broad-phase refinement of overlapping groups. */
    refinement?: IAutoMovieSceneCollision.IProps["refinement"];
    /** Work the observation may spend. */
    limits: IPlacedSceneCollisionLimits;
    /** Filled at return with the work actually spent, for budget measurement. */
    spent?: IPlacedSceneCollisionLimits;
  }

  /** Collision findings and coverage rows for the frame. */
  export type IPlacedSceneCollisionResult = Pick<
    IAutoMovieInspectionDiagnostics,
    "findings" | "coverage"
  >;
  /**
   * Select active checks in declaration order at the placed sample.
   *
   * Use support, grip and custody windows at the sample second. Continuity
   * uses both shot clocks across the preceding output boundary, with retimes
   * and breaks respected. Compare only when both endpoint records are valid.
   * Repeated, reverse and out-of-order reads select the same checks.
   *
   * @param props The placed sample, the output rate and the declarations.
   * @returns The observer's checks for this sample, in declaration order.
   */
  export function selectPlacedChecks(
    props: IAutoMovieRenderSelectPlacedChecksProps,
  ): IAutoMovieRenderObservePlacedSceneCheck[] {
    return selectPlacedChecksImplementation(props);
  }
  /**
   * Read the settled scene and run its source-selected checks.
   *
   * Read current world matrices without seeking or choosing intended contact.
   *
   * @param props The original scene, delivery camera, placed clock and checks.
   * @returns Findings and coverage for this placed observation.
   */
  export function observePlacedScene(
    props: IAutoMovieRenderObservePlacedSceneProps,
  ): IAutoMovieRenderObservePlacedSceneResult {
    return observePlacedSceneImplementation(props);
  }
  /**
   * Observe one already placed scene frame for external contact and certified
   * interval violations. Every drawn object of a layer is collected once; the
   * result reports confirmed findings and unresolved coverage under the
   * supplied work limits.
   *
   * @param props The clock, layers, contact query, refinement and work limits.
   * @returns Findings and coverage rows for the frame.
   */
  export function observePlacedSceneCollisions(
    props: AutoMovieRenderInspection.IPlacedSceneCollisionProps,
  ): AutoMovieRenderInspection.IPlacedSceneCollisionResult {
    return observePlacedSceneCollisionsImplementation(props);
  }
  /**
   * Check the motion between the preceding output instant and the placed one
   * for crossings that neither placed frame shows, by bounded subdivision.
   *
   * Both endpoints are placed through the subject's own synchronous placement.
   * A pair is examined when it is external, neither endpoint confirms it, its
   * motion exceeds half the thinner part's thickness, and its conservative
   * swept bounds overlap: each endpoint box enlarged by half of the part's
   * largest feature displacement, which covers a rotation of up to half a turn.
   * The interval is bisected at placed instants until a midpoint confirms the
   * pair, every remaining span moves less than that half-thickness or leaves
   * the swept bounds apart, or a work limit is reached. The comparison budget
   * covers broad pair visits as well as their contact and witness queries.
   * No interval crossing a cut or a declared break is examined. The drawn
   * instant is placed again before returning, so every host keeps drawing it.
   *
   * @param props The span, its continuity, the placement and layer readers, the
   *   contact query and the work limits.
   * @returns Sub-frame findings with their bracketing span, and one coverage
   *   row per layer and per unresolved pair.
   */
  export function observePlacedSceneCollisionMotion(
    props: AutoMovieRenderInspection.IPlacedSceneCollisionMotionProps,
  ): AutoMovieRenderInspection.IPlacedSceneCollisionResult {
    return observePlacedSceneCollisionMotionImplementation(props);
  }
  /**
   * Draw sampled trails as marks for one drawn second: each moving object's
   * path as a line through its samples with a tick at every sample, and the
   * sample of the drawn second emphasised.
   *
   * Per trail, at path `<object path>/trail`: a polyline of kind `trail`
   * through the samples in time order, a points mark of the same kind with one
   * tick per sample, and a points mark of kind `trail/now` while `seconds` lies
   * in the sampled segment. Inside a segment the closest sample is highlighted,
   * favoring the earlier one on a tie. A stationary sample sequence has one
   * tick. The marks use world metres. At the exact drawn sample, its optional
   * authored route is a separate `trail/route` polyline.
   *
   * | Kind        | Label                       | Colour               |
   * | ----------- | --------------------------- | -------------------- |
   * | `trail`     | `trail`                     | Chocolate `d2691e`   |
   * | `trail/now` | `trail at the drawn second` | Dodger blue `1e90ff` |
   *
   * @param trails The trails, as `AutoMovieRenderInspection.sampleTrails`
   *   returns them.
   * @param seconds The drawn film second.
   * @returns Each available authored route for the drawn sample, its observed
   *   line and ticks, and the emphasized current tick.
   */
  export function markTrails(
    trails: readonly IAutoMovieInspectionTrail[],
    seconds: number,
  ): IAutoMovieMark[] {
    return markInspectionTrails(trails, seconds);
  }

  /**
   * Apply a reversible inspection to a built scene.
   *
   * Validate selection first. The handle updates marks and shades after each seek
   * and restores camera-independent scene changes on release. Failure rolls back
   * earlier steps.
   *
   * With section clipping, custom shader materials must include Three.js clipping
   * chunks. Underlay pins set scale and rotation. Corner layouts must match the
   * image aspect ratio within 1%.
   */
  export function apply(
    props: IAutoMovieRenderApplyInspectionProps,
  ): IAutoMovieRenderInspectionHandle {
    return applyRenderInspection(props);
  }

  /**
   * Plan ascending trail sample times on the subject interval.
   *
   * Require positive reach and rate. Refuse more than 1,201 samples before placement.
   */
  export function planTrailTimes(
    props: IAutoMoviePlanInspectionTrailTimesProps,
  ): number[] {
    return planInspectionTrailTimes(props);
  }

  /** Explicit input for sequential scene-trail sampling. */
  export interface ISampleTrailsProps {
    /** The scene containing the built subject. */
    scene: THREE.Scene;
    /** Path pattern selecting the objects whose trails are sampled. */
    pattern: string;
    /** Film seconds, sorted by the sampler before seeking. */
    times: readonly number[];
    /** Places the subject at a film second and resolves when it can be read. */
    seek: (seconds: number) => Promise<void>;
  }

  /**
   * Sample world origins for the shallowest matching paths.
   *
   * Seek in order and leave the scene at the last sample. Split on missing,
   * replaced or unmeasurable objects or changed ancestry. Refuse an invalid time
   * set, over 1,201 samples, over 64 paths, an unmatched path or a failed seek.
   */
  export function sampleTrails(
    props: ISampleTrailsProps,
  ): Promise<IAutoMovieInspectionTrail[]> {
    return readInspectionTrailSamples(props);
  }

  /** Explicit input for projected inspection labels. */
  export interface IPlaceLabelsProps {
    /** Paths to label with their world-space bounds in metres. */
    boxes: readonly AutoMovieRenderInspection.ILabelBox[];
    /**
     * The camera used to draw the picture, with current world and projection
     * matrices.
     */
    camera: THREE.Camera;
    /** Picture width in pixels. */
    width: number;
    /** Picture height in pixels. */
    height: number;
    /** Size of one label font pixel in picture pixels. */
    scale: number;
  }

  /**
   * Admit projected labels in input order against their paint boxes.
   *
   * Drop labels behind the camera, outside the picture or overlapping prior boxes.
   * Require positive safe-integer dimensions and scale.
   */
  export function placeLabels(
    props: IPlaceInspectionLabelsProps,
  ): IAutoMovieInspectionLabelPlacement {
    return placeInspectionLabels(props);
  }

  /** One path to label and its world-space bounds. */
  export interface ILabelBox {
    /** The labelled object path. */
    path: string;
    /** The bounds' minimum corner, world metres. */
    min: IAutoMovieVector3;
    /** The bounds' maximum corner, world metres. */
    max: IAutoMovieVector3;
  }

  /** The settled scene, the camera a frame is drawn through and one point. */
  export interface IPickProps {
    /** The settled scene, before inspection overlays are installed. */
    scene: THREE.Scene;
    /** The camera the frame is drawn through, with current matrices. */
    camera: THREE.Camera;
    /** The point, as fractions of the frame from its top-left corner. */
    point: IAutoMovieInspectionPickPoint;
  }

  /**
   * Read all visible posed surfaces under one camera point, nearest first.
   *
   * Use the settled scene before inspection changes its layers or materials.
   * Report transparent hits and the dominant bone where available. Report
   * unreadable instanced, batched or GPU-displaced meshes as skipped.
   *
   * @param props The scene, the camera and the point.
   * @returns The point, its ordered hits and the meshes it could not read.
   */
  export function pick(props: IPickProps): IAutoMovieInspectionPick {
    return pickRenderInspection(props);
  }
}
