import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieJointAxes } from "../skeleton/IAutoMovieJointAxes";
import type { IAutoMovieJointPose } from "./IAutoMovieJointPose";
import type { IAutoMoviePose } from "./IAutoMoviePose";
import type { IAutoMovieResolvedBone } from "./IAutoMovieResolvedBone";
import type { IAutoMovieResolvedBones } from "./IAutoMovieResolvedBones";

/**
 * Contracts of an immutable prepared rig, as `prepareSkeletonPoseResolution`
 * returns it: forward kinematics of one fixed skeleton and clinical mapping,
 * independent of later edits of the source rig or tables.
 *
 * Every query admits the current complete pose it is given and keeps nothing
 * of it; a rig holds only what its preparation fixed. The engine admits only
 * rigs and readings it produced itself, so a structural copy of these shapes is
 * refused at run time.
 */
export namespace IAutoMovieSkeletonPoseResolution {
  /**
   * Clinical flexion, abduction and twist per bone, degrees or null, in their
   * tuple order.
   */
  export type IJoints = Partial<
    Record<
      AutoMovieHumanoidBone,
      readonly [
        IAutoMovieJointPose["flexion"],
        IAutoMovieJointPose["abduction"],
        IAutoMovieJointPose["twist"],
      ]
    >
  >;

  /** A fixed source pose with its demanded bones, answering edits of it. */
  export interface IOverlayReader {
    /**
     * Apply complete edits to the fixed source and return fresh requested
     * frames by index.
     */
    resolveMap(
      edits: readonly IAutoMovieJointPose[],
    ): IAutoMovieResolvedBones;

    /**
     * Apply complete edits to the fixed source and return fresh requested
     * frames parent-first.
     */
    resolve(
      edits: readonly IAutoMovieJointPose[],
    ): IAutoMovieResolvedBone[];
  }

  /**
   * One pose as a rig admitted it, handed by the pose's producer to the readers
   * of its bones.
   */
  export interface IReading {
    /**
     * Every reachable bone as a fresh frame by index. A reader of fewer bones
     * prepares its demand once (`IRig.prepareBones`) and reads this reading
     * through it (`IBoneDemand.read`).
     */
    map(): IAutoMovieResolvedBones;

    /**
     * A bone's row in the reading (the rig's rooted parent-first order), or -1
     * for a bone the rig does not reach: the index the frame reads take.
     */
    index(bone: AutoMovieHumanoidBone): number;

    /**
     * The world position of the bone at a row, model metres, written into the
     * caller's vector: the record `map` returns for it would hold the same
     * numbers.
     */
    position(index: number, into: IAutoMovieVector3): IAutoMovieVector3;

    /**
     * The world rotation of the bone at a row, written into the caller's
     * quaternion.
     */
    rotation(index: number, into: IAutoMovieQuaternion): IAutoMovieQuaternion;

    /** The bone at a row as a fresh record, for a caller that keeps it. */
    bone(index: number): IAutoMovieResolvedBone;
  }

  /**
   * A rig's fixed requested-bone snapshot; queries supply complete current
   * poses.
   */
  export interface IBoneDemand {
    /**
     * The captured bones of a pose this rig already admitted (`IRig.read`),
     * fresh, without admitting again; a reading of another rig or a copied one
     * throws.
     */
    read(
      reading: IAutoMovieSkeletonPoseResolution.IReading,
    ): IAutoMovieResolvedBones;

    /**
     * Admit the current complete pose and return the captured bones by index.
     */
    map(
      pose: IAutoMoviePose,
    ): IAutoMovieResolvedBones;

    /**
     * Admit the current complete pose and return the captured bones' fresh
     * model-metre frames in capture order.
     */
    resolve(
      pose: IAutoMoviePose,
    ): IAutoMovieResolvedBone[];
  }

  /**
   * Immutable prepared forward kinematics of one fixed rig and clinical
   * mapping.
   */
  export interface IRig {
    /**
     * Bind fixed output names. The first reader snapshots the current joint
     * tuples. The second reads the root pose and returns fresh bones by index.
     */
    prepareTuples(
      requested?: readonly AutoMovieHumanoidBone[],
    ): (joints: IAutoMovieSkeletonPoseResolution.IJoints) =>
      (pose: Omit<IAutoMoviePose, "joints">) => IAutoMovieResolvedBones;

    /**
     * Admit one current clinical joint against the rig's fixed axes and frame
     * and return a fresh quaternion. Every coordinate is checked.
     */
    joint(
      joint: IAutoMovieJointPose,
    ): IAutoMovieQuaternion;

    /**
     * Admit and snapshot a fixed source pose, optionally binding names, for
     * baseline-plus-edit queries.
     */
    preparePose(
      source: IAutoMoviePose,
      requested?: readonly AutoMovieHumanoidBone[],
    ): IAutoMovieSkeletonPoseResolution.IOverlayReader;

    /**
     * Snapshot reachable requested names and their order once for repeated
     * queries.
     */
    prepareBones(
      requested: readonly AutoMovieHumanoidBone[],
    ): IAutoMovieSkeletonPoseResolution.IBoneDemand;

    /**
     * Admit a complete pose once and return it as a reading for every consumer
     * of that pose's bones.
     */
    read(
      pose: IAutoMoviePose,
    ): IAutoMovieSkeletonPoseResolution.IReading;

    /**
     * Immutable merged raw-axis snapshot for the same rig's inverse kinematics;
     * normalization stays lazy at each use.
     */
    readonly jointAxes: Readonly<
      Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>
    >;

    /**
     * Admit the current pose in order and return every reachable bone's fresh
     * frame by index. A reader of fewer bones prepares its demand once
     * (`prepareBones`).
     */
    resolveMap(
      pose: IAutoMoviePose,
    ): IAutoMovieResolvedBones;

    /**
     * Admit the current pose in order and return every reachable bone's fresh
     * model-metre frame, parent-first.
     */
    resolve(
      pose: IAutoMoviePose,
    ): IAutoMovieResolvedBone[];
  }
}
