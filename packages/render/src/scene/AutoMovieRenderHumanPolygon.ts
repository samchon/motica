import type {
  IAutoMovieHumanSkeleton,
  IAutoMovieMotionError,
  IAutoMoviePhysicalProfile,
  IAutoMoviePolygonBodyCue,
  IAutoMovieProductionFrameRate,
  IAutoMovieProductionRenderLayer,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieShot,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IEvaluatedInstancedTrackPart } from "../internal/instanced-polygon/IEvaluatedInstancedTrackPart";
import type { IEvaluatedInstancedTrackPose } from "../internal/instanced-polygon/IEvaluatedInstancedTrackPose";
import type { IFilteredPolygonTrackBones } from "../internal/instanced-polygon/IFilteredPolygonTrackBones";
import type { IInstancedPolygonActorInput } from "../internal/instanced-polygon/IInstancedPolygonActorInput";
import type { IInstancedPolygonTrack } from "../internal/instanced-polygon/IInstancedPolygonTrack";
import type { IInstancedPolygonTracksObject } from "../internal/instanced-polygon/IInstancedPolygonTracksObject";
import type { IInstancedPolygonTracksOptions } from "../internal/instanced-polygon/IInstancedPolygonTracksOptions";
import type { IInstancedPolygonTracksStats } from "../internal/instanced-polygon/IInstancedPolygonTracksStats";
import type { IInstancedTrackPagePlan } from "../internal/instanced-polygon/IInstancedTrackPagePlan";
import type { IInstancedTrackPagingPlan } from "../internal/instanced-polygon/IInstancedTrackPagingPlan";
import type { IInstancedTrackUniforms } from "../internal/instanced-polygon/IInstancedTrackUniforms";
import type { IPolygonTrackDetailThresholds } from "../internal/instanced-polygon/IPolygonTrackDetailThresholds";
import type { PolygonTrackDetailLevel } from "../internal/instanced-polygon/PolygonTrackDetailLevel";
import { buildInstancedPolygonActors } from "../internal/instanced-polygon/buildInstancedPolygonActors";
import { evaluateInstancedTrackPose } from "../internal/instanced-polygon/evaluateInstancedTrackPose";
import { filterPolygonTrackBones } from "../internal/instanced-polygon/filterPolygonTrackBones";
import { planInstancedTrackPages } from "../internal/instanced-polygon/planInstancedTrackPages";
import { selectPolygonTrackDetailLevel } from "../internal/instanced-polygon/selectPolygonTrackDetailLevel";
import type { IBuildPolygonShotActorInput } from "../internal/polygon-body/IBuildPolygonShotActorInput";
import type { IBuildPolygonShotActorResult } from "../internal/polygon-body/IBuildPolygonShotActorResult";
import { buildPolygonShotActor } from "../internal/polygon-body/buildPolygonShotActor";
import { buildRenderHumanPolygon } from "../internal/polygon-body/buildRenderHumanPolygon";
import { buildRenderHumanPolygonPresentation } from "../internal/polygon-body/buildRenderHumanPolygonPresentation";
import { createRenderPolygonFigure } from "../internal/polygon-body/createRenderPolygonFigure";
import type { AutoMovieRenderHumanCartoon } from "./AutoMovieRenderHumanCartoon";

/**
 * Three drawing handles for the rigid polygon mannequin.
 *
 * Octagonal sections follow the canonical Human bones and joint placements.
 */
export namespace AutoMovieRenderHumanPolygon {
  /** Source-clock readers and authored cues for one actor's visible drawing. */
  export interface IPresentation {
  /** Exact staged actor identity. Only matching cues apply to this drawing. */
    subject: string;

  /**
     * Cues in shot-local source seconds. Selected bone subtrees must be
     * disjoint.
     */
    cues: readonly IAutoMoviePolygonBodyCue[];

  /**
     * Read the complete deterministic pose in Human body coordinates at
     * shot-local source seconds.
     */
    poseAt: (seconds: number) => Pick<IAutoMovieHumanSkeleton.IOutput, "posed">;

  /**
     * Read the actor-local to shot-world rigid frame at shot-local source
     * seconds. Omission means identity. The host applies this frame through the
     * drawing's parent.
     */
    actorFrameAt?: (seconds: number) => IAutoMovieRigidTransform;
  }

  /** Actual rigid polygon drawing and its owned resource lifetime. */
  export interface IDrawing {
  /** Actor-local root; the host applies actor placement through its parent. */
    object: THREE.Group;

  /** Flat rigid surface modules, individually bound by evaluator bone id. */
    surface: THREE.Group;

  /** Matching construction diagnostics; initially hidden. */
    sections: THREE.Group;

  /** Actual surface mesh by emitted bone identity, stable until disposal. */
    parts: ReadonlyMap<string, THREE.Mesh>;

  /**
     * Posed groups by original bone identity, including non-emitting joints.
     */
    bones: ReadonlyMap<string, THREE.Group>;

  /** Surface and diagnostic groups sharing each emitted bone placement. */
    bindings: ReadonlyMap<string, readonly THREE.Object3D[]>;

  /** Actual head group and its emitted, unposed local polygon extent. */
    head: IDrawingHead;

  /**
     * Apply an admitted complete pose to existing polygon groups and refresh
     * world matrices; a chest compression flattens the chest front to back,
     * and its absence restores it.
     */
    setPose: (
      output: Pick<IAutoMovieHumanSkeleton.IOutput, "posed" | "compression">,
    ) => void;

  /**
     * Replace emitted-part RGB overrides; undefined restores the borrowed clay
     * material.
     */
    setPartColors: (colors?: Readonly<Record<string, number>>) => void;

  /**
     * Attempt retirement of owned drawing resources once; attached faces remain
     * caller-owned.
     */
    dispose: () => void;
  }

  /** The unposed head front and posed attachment object of {@link IDrawing}. */
  export interface IDrawingHead extends AutoMovieRenderHumanCartoon.IHeadBounds {
    /** Attach separately owned geometry in head-local metres. */
    object: THREE.Group;
  }

  /** Display colours and contact profile. */
  export interface IBuildOptions {
  /** RGB hex overrides keyed by emitted bone name; omitted parts retain clay. */
    partColors?: Readonly<Record<string, number>>;
    /**
     * The body's contact profile (`IAutoMovieHumanCanonicalBody.IBody.profile`
     * of the body the bones come from). The drawing declares the pairs of its
     * own parts the profile never lets collide: the parts of one segment, a
     * joint's two segments and the profile's declared pairs. The placed-scene
     * collision check skips those pairs and still compares every other pair,
     * grading one within the human skin's give
     * (`AutoMovieEngineKinematics.HUMANOID_SKIN_GIVE`, the motion tangle
     * audit's limit) as a resting contact and a deeper one as an error.
     * Omitted, every pair of the drawing's parts is compared with no give.
     */
    profile?: IAutoMoviePhysicalProfile;
  }

  /** An owned drawing with its admitted source-clock presentation. */
  export interface IPresentationDrawing extends IDrawing {
    /** Apply the base pose and admitted cues at the given shot-local second. */
    drawAt: (seconds: number) => IAutoMovieResult<null, IAutoMovieMotionError>;
  }

  /** Inputs for building and sampling one polygon actor within a compiled shot. */
  export interface IBuildShotActorProps {
  /** Compiled shot and its optional body presentation cues. */
    shot: Pick<IAutoMovieShot, "id" | "polygonBodyCues">;
  /** Staged actor id. */
    subject: string;
  /** Bind bones and placements used to build the polygon drawing. */
    opening: Pick<IAutoMovieHumanSkeleton.IOutput, "bones" | "posed">;
  /** Canonical body-frame pose at a shot-local time. */
    poseAt: (seconds: number) => Pick<IAutoMovieHumanSkeleton.IOutput, "posed">;
  /** Deterministic actor rigid frame at shot-local time in scene-world axes. */
    actorFrameAt?: (seconds: number) => IAutoMovieRigidTransform;
  /** Production frame grid used by the layer's source frame. */
    frameRate: IAutoMovieProductionFrameRate;
  /** Optional palette by emitted bone name. */
    partColors?: Readonly<Record<string, number>>;
  }

  /** Polygon drawing and layer sampler for a compiled shot. */
  export interface IShotActor {
  /** Drawing to mount in the shot scene and dispose when finished. */
    drawing: IDrawing;
  /** Evaluate the visible actor for an admitted render layer of this shot. */
    drawLayer: (layer: IAutoMovieProductionRenderLayer) => IAutoMovieResult<null, IAutoMovieMotionError>;
  }

  /** Input needed to create a posed polygon figure. */
  export interface ICreateFigureProps {
    /** Evaluate a pose to rest bones and placements; called once with neutral. */
    evaluate: (
      pose: Readonly<Record<string, never>>,
    ) => Pick<IAutoMovieHumanSkeleton.IOutput, "bones" | "posed">;
    /** RGB overrides by emitted bone. */
    partColors?: Readonly<Record<string, number>>;
    /** The evaluated body's contact profile, as in {@link IBuildOptions}. */
    profile?: IAutoMoviePhysicalProfile;
  }

  /** A posed polygon figure and its owned face/drawing lifecycle. */
  export interface IFigure {
  /** The figure's root; the host places the actor through its parent. */
    readonly object: THREE.Group;
  /** The underlying drawing, for colours, bone groups and attachments. */
    readonly drawing: IDrawing;
  /** Requested face fields outside the cartoon's supported subset. */
    unsupported: readonly string[];
  /** Apply an evaluated pose and the face for a head pose and expression. */
    place(
      output: Pick<IAutoMovieHumanSkeleton.IOutput, "posed" | "compression">,
      head?: AutoMovieRenderHumanCartoon.IHeadPose,
      expression?: AutoMovieRenderHumanCartoon.IExpression,
    ): void;
  /** Release the face and drawing once; later `place` calls throw. */
    dispose(): void;
  }

  /**
   * Build a rigid polygon drawing from Human-frame rest bones and placements.
   *
   * Every module is procedural and comes from the skeleton alone: joint
   * positions, tips and skin girth radii, never the Human's skin surfaces, so the
   * polygon figure keeps working however the realistic skin is built. The
   * engine's `resolveHumanoidRingModules` owns the rings and their
   * points, which the physical profile also takes its colliders from. Modules use
   * eight-sided sections at their selected levels. Joint spans set torso, palm
   * and foot breadth; girth radii set thickness. Stock chin and heel landmarks
   * shape their existing modules without changing the joint transforms. Each
   * rest-space module is moved once by its bone's world placement. Adjacent rigid
   * modules can overlap or separate when posed; this is not skin binding or a
   * watertight skin.
   *
   * The chest includes an intermediate shoulder section. Rounded elbow, knee
   * and wrist ends use beveled rings around their original pivots.
   *
   * The head attachment uses the head joint's rest axes: +X forward, +Y up and +Z
   * left. Its bounds describe the emitted polygon, before the posed transform.
   * The caller may attach a face to `head.object` in that same local frame.
   *
   * @param output Generated bones and placements.
   * @param options Display colours and the body's contact profile.
   * @returns Owned surface, actual bone/mesh registries, pose/palette ports,
   *   generating sections, head attachment and cleanup. Local probe points use
   *   registered rest point minus the corresponding rest joint; actor-root
   *   placement belongs to the parent.
   *   For a stock head with both rest eye joints, the attachment includes
   *   facial sites for the optional cartoon marks.
   * @throws {Error} When required bones, placements or dimensions are invalid.
   */
  export const build: typeof buildRenderHumanPolygon = buildRenderHumanPolygon;

  /**
   * Build a drawing and prepare its authored body cues.
   *
   * A refusal keeps the base pose and each independently admitted cue. Dispose
   * the retained drawing when finished with either outcome.
   */
  export function buildPresentation(
    output: Pick<IAutoMovieHumanSkeleton.IOutput, "bones" | "posed">,
    presentation: IPresentation,
    options: IBuildOptions = {},
  ): IAutoMovieResult<IPresentationDrawing, IAutoMovieMotionError> {
    return buildRenderHumanPolygonPresentation(output, presentation, options);
  }

  /**
   * Build a polygon actor and its source-frame sampler for a compiled shot. A
   * film host mounts the drawing in the shot scene and supplies `drawLayer` as a
   * layer preparation callback. Its source frame accounts for cuts and trims. If
   * an actor frame is supplied, the sampler also places the drawing at that world
   * frame under its rigid parent. Without a supplied frame the cue's shot axes
   * coincide with the drawing's axes at the origin. Dispose the drawing with the
   * usual polygon drawing owner.
   */
  export function buildShotActor(
    input: IBuildPolygonShotActorInput,
  ): IAutoMovieResult<IBuildPolygonShotActorResult, IAutoMovieMotionError> {
    return buildPolygonShotActor(input);
  }

  /**
   * A posed polygon figure with its cartoon face: the original polygon drawing
   * ({@link AutoMovieRenderHumanPolygon.build}) built once from the evaluator's neutral output,
   * and a face ({@link AutoMovieRenderHumanCartoon.buildFace}) on its actual head front.
   *
   * `place` applies a pose to the existing rigid groups. Changes in jaw or
   * expression replace the fitted marks and release the previous geometry.
   * Gaze updates the existing pupils.
   *
   * The optional body profile supplies its original joins. Each fitted mark
   * is excluded from contact with the head and the other marks.
   *
   * @returns The figure's root object, its drawing, the pose port and disposal.
   */
  export function createFigure(input: ICreateFigureProps): IFigure {
    return createRenderPolygonFigure(input);
  }

  /** Prepared GPU display-row track of one individually performed actor. */
  export type IInstancedTrack = IInstancedPolygonTrack;

  /** Actor input for GPU-sampled instanced rigid-part drawing. */
  export type IInstancedActorInput = IInstancedPolygonActorInput;

  /** Texture sizing and paging options for instanced polygon tracks. */
  export type IInstancedTracksOptions = IInstancedPolygonTracksOptions;

  /** Draw, paging and CPU-write statistics for instanced polygon tracks. */
  export type IInstancedTracksStats = IInstancedPolygonTracksStats;

  /** Live GPU-sampled instanced polygon batch and its resource lifetime. */
  export type IInstancedTracksObject = IInstancedPolygonTracksObject;

  /** One prepared time-window page of an instanced track texture. */
  export type IInstancedTrackPage = IInstancedTrackPagePlan;

  /** Texture sizing and paging plan for a cohort of instanced tracks. */
  export type IInstancedTrackPaging = IInstancedTrackPagingPlan;

  /** Shared GPU uniforms for an instanced polygon track batch. */
  export type IInstancedUniforms = IInstancedTrackUniforms;

  /** Evaluated part transform from a packed instanced display track. */
  export type IEvaluatedTrackPart = IEvaluatedInstancedTrackPart;

  /** Evaluated root and part poses from a packed instanced display track. */
  export type IEvaluatedTrackPose = IEvaluatedInstancedTrackPose;

  /** Filtered bone list and frame-rate divisor for a detail level. */
  export type IFilteredTrackBones<Bone extends string> =
    IFilteredPolygonTrackBones<Bone>;

  /** Projected-size detail level for an individually performed actor. */
  export type TrackDetailLevel = PolygonTrackDetailLevel;

  /** Projected-height thresholds selecting an actor's detail level. */
  export type ITrackDetailThresholds = IPolygonTrackDetailThresholds;

  /**
   * Build one GPU-sampled instanced rigid-part batch for individually performed
   * polygon actors.
   *
   * @param actors Actors with their rest skeletons and prepared display tracks.
   * @param options Optional WebGL texture size and page byte limits.
   * @returns The instanced or batched mesh handle, uniforms, paging plan and
   *   disposal.
   */
  export function buildInstancedTracks(
    actors: readonly IInstancedActorInput[],
    options?: IInstancedTracksOptions,
  ): IInstancedTracksObject {
    return buildInstancedPolygonActors(actors, options);
  }

  /**
   * Choose an actor's fixed shot detail level from its projected pixel height.
   *
   * @param projectedPixels Actor projected pixel height at preparation.
   * @param thresholds Optional pixel thresholds and distant rate divisor.
   * @returns The selected detail level (`"full"`, `"body"`, or `"distant"`).
   */
  export function selectTrackDetailLevel(
    projectedPixels: number,
    thresholds?: ITrackDetailThresholds,
  ): TrackDetailLevel {
    return selectPolygonTrackDetailLevel(projectedPixels, thresholds);
  }

  /**
   * Filter a bone demand list for a chosen detail level and return its rate
   * divisor.
   *
   * @param bones Full emitted bone names.
   * @param level Detail level chosen at shot preparation.
   * @param thresholds Optional detail thresholds.
   * @returns The retained bones and frame-rate divisor.
   */
  export function filterTrackBones<Bone extends string>(
    bones: readonly Bone[],
    level: TrackDetailLevel,
    thresholds?: ITrackDetailThresholds,
  ): IFilteredTrackBones<Bone> {
    return filterPolygonTrackBones(bones, level, thresholds);
  }

  /**
   * Plan RGBA32F texture pages and byte budgets for a cohort of actor tracks.
   *
   * @param tracks Prepared actor display tracks.
   * @param maxTextureSize Maximum 2D texture dimension (`4096` default).
   * @param maxPageBytes Maximum RGBA32F byte budget per page (`64 MiB` default).
   * @returns The complete texture sizing and paging plan.
   */
  export function planTrackPages(
    tracks: readonly IInstancedTrack[],
    maxTextureSize?: number,
    maxPageBytes?: number,
  ): IInstancedTrackPaging {
    return planInstancedTrackPages(tracks, maxTextureSize, maxPageBytes);
  }

  /**
   * Evaluate one packed display track at a film second using the same linear
   * translation and shortest-arc nlerp quaternion formula as the GPU shader.
   *
   * @param track Packed display track.
   * @param seconds Film second to evaluate.
   * @param sampleIndex Sub-frame sample index (`0` default).
   * @returns The interpolated root frame and part transforms.
   */
  export function evaluateTrackPose(
    track: IInstancedTrack,
    seconds: number,
    sampleIndex?: number,
  ): IEvaluatedTrackPose {
    return evaluateInstancedTrackPose(track, seconds, sampleIndex);
  }
}
