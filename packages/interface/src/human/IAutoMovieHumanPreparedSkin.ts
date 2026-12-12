import type { IAutoMovieMesh } from "../model/IAutoMovieMesh";
import type { IAutoMovieModel } from "../model/IAutoMovieModel";
import type { IAutoMovieResolvedBone } from "../pose/IAutoMovieResolvedBone";
import type { IAutoMovieRestFrame } from "../pose/IAutoMovieRestFrame";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieJointAxes } from "../skeleton/IAutoMovieJointAxes";
import type { IAutoMovieSkeleton } from "../skeleton/IAutoMovieSkeleton";
import type { IAutoMovieHumanMaterialCoordinate } from "./IAutoMovieHumanMaterialCoordinate";
import type { IAutoMovieHumanPreparedSkinEye } from "./IAutoMovieHumanPreparedSkinEye";
import type { IAutoMovieHumanPreparedSkinJaw } from "./IAutoMovieHumanPreparedSkinJaw";
import type { IAutoMovieHumanPreparedSkinMouthPart } from "./IAutoMovieHumanPreparedSkinMouthPart";
import type { IAutoMovieHumanSkinDiscardSummary } from "./IAutoMovieHumanSkinDiscardSummary";
import type { IAutoMovieHumanSkinInstance } from "./IAutoMovieHumanSkinInstance";
import type { IAutoMovieHumanSkinPoint } from "./IAutoMovieHumanSkinPoint";
import type { IAutoMovieHumanSkinPreparationStage } from "./IAutoMovieHumanSkinPreparationStage";
import type { IAutoMovieHumanTongueMotion } from "./IAutoMovieHumanTongueMotion";

/**
 * Immutable prepared realistic Human shape ready for zero-regeneration posing
 * across any number of independent runtime instances.
 *
 * Follows the glTF / MPFB2 / Anny standard: the rest skin is realized once per
 * shape, joints and inverse binds are derived from its anatomical frames,
 * shape-invariant weights are sampled from normalized material coordinates
 * with at most four normalized influences per vertex, and twist helpers plus
 * joint-driven morph targets handle deformation.
 */
export interface IAutoMovieHumanPreparedSkin {
  /** Shape input revision identifier keying this prepared immutable shape. */
  readonly revision: string;

  /** Canonical 55-bone humanoid skeleton derived from this shape's rest frames. */
  readonly skeleton: IAutoMovieSkeleton;

  /** Per-bone clinical joint axes (ISB conventions where defined). */
  readonly jointAxes: Readonly<
    Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>
  >;

  /** Per-bone clinical rest frames mapping clinical angles into rig space. */
  readonly restFrames: Readonly<
    Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>
  >;

  /** Resolved rest-pose bone transforms (parent before child, metres). */
  readonly restBones: readonly IAutoMovieResolvedBone[];

  /**
   * Complete consumer-ready model carrying the skinned body mesh, rigidly
   * attached eye globes and mouth parts, skeleton and materials.
   */
  readonly model: IAutoMovieModel;

  /** Skinned neutral body mesh with weights, roll helpers and corrective targets. */
  readonly bodyMesh: IAutoMovieMesh;

  /** Independent eye globe meshes attached to `leftEye` and `rightEye`. */
  readonly eyeMeshes: readonly IAutoMovieHumanPreparedSkinEye[];

  /**
   * The mouth's teeth, gums and tongue, each attached to `head` or `jaw`;
   * empty without a mouth.
   */
  readonly mouthMeshes: readonly IAutoMovieHumanPreparedSkinMouthPart[];

  /**
   * Flat `[owner, station, phase]` per `bodyMesh` vertex: the index into
   * `owners`, the station normalized to `[0, 1]` over that owner's vertices and
   * the phase in radians, as the realization emits them.
   */
  readonly coordinates: Float64Array;

  /** Surface owner names by owner index, as the realization emits them. */
  readonly owners: readonly string[];

  /** The jaw, as a jaw pose turns and moves it. */
  readonly jaw: IAutoMovieHumanPreparedSkinJaw;

  /**
   * Each tongue pose field's motions on the skeleton's tongue helpers, as the
   * MetaHuman tongue controls move its tongue joints; empty while the skin
   * has no tongue.
   */
  readonly tongueMotions: readonly IAutoMovieHumanTongueMotion[];

  /** Wall-clock time of each preparation stage, in the order they ran. */
  readonly stages: readonly IAutoMovieHumanSkinPreparationStage[];

  /** Per-owner four-influence weight truncation summary recorded at bind time. */
  readonly discardedWeightStats: Readonly<
    Record<string, IAutoMovieHumanSkinDiscardSummary>
  >;

  /** The material coordinate of one `bodyMesh` vertex, built on request. */
  coordinate(vertex: number): IAutoMovieHumanMaterialCoordinate;

  /**
   * Locate a normalized material coordinate on the skin, for an overlay or an
   * attachment: the triangle of the coordinate's owner whose chart, the
   * corners' stations and phases, holds it, and its barycentric weights there,
   * or the nearest point of the owner's nearest triangle in the chart when
   * none holds it. A vertex's own coordinate locates that vertex.
   *
   * @throws For an owner the skin has no triangle of.
   */
  locate(coord: IAutoMovieHumanMaterialCoordinate): IAutoMovieHumanSkinPoint;

  /** Create a new independent mutable pose instance sharing this prepared shape. */
  instantiate(): IAutoMovieHumanSkinInstance;
}
