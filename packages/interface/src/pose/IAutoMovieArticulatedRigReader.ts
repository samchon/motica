import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieJointPose } from "./IAutoMovieJointPose";

/**
 * An independently prepared rigid tree in its owner's closed bone vocabulary.
 *
 * @template Bone The rig's semantic bone names.
 */
export interface IAutoMovieArticulatedRigReader<Bone extends string> {
  /** Parent-first semantic bone names, frozen independently of the input. */
  readonly bones: readonly Bone[];

  /**
   * Prepare the reading of some links: only these and their ancestors are
   * composed, each to the same frame a full read gives, and only their
   * spherical values are checked against their limits.
   *
   * @param only The links a caller reads; absent, every link.
   * @returns The reader of a pose's joints, root and travels.
   * @throws {RangeError} For a link the rig lacks.
   */
  demand(only?: readonly Bone[]): IAutoMovieArticulatedRigReader.IDemand;

  /**
   * Prepare a contiguous spherical path from an already admitted parent frame.
   *
   * Angular admission and composition follow {@link demand}. The caller supplies
   * the unchanged parent frame and uses default travel for the enclosing pose.
   * A missing, empty or unsupported path returns `undefined`.
   */
  prepareSphericalPath?(
    parent: Bone,
    links: readonly Bone[],
  ): IAutoMovieArticulatedRigReader.ISphericalPath | undefined;
}

/** Companion types of {@link IAutoMovieArticulatedRigReader}. */
export namespace IAutoMovieArticulatedRigReader {
  /** Read a spherical path's terminal frame from its admitted parent, in metres. */
  export type ISphericalPath = (
    parent: IAutoMovieRigidTransform,
    joints: readonly (Pick<IAutoMovieJointPose, "flexion" | "abduction" | "twist"> | undefined)[],
  ) => IAutoMovieRigidTransform;

  /** The reader of one demand of links. */
  export interface IDemand {
    /**
     * Compute fresh world rigid transforms; absent joints are neutral.
     *
     * Spherical joints read `joints`, one-degree-of-freedom joints read
     * `travels`. A coupled joint takes the value its coupling gives from its
     * leader; it may be named in `travels` only when its coupling is
     * reversible, and then its leader is derived from it. Every value, given
     * or derived, must lie within its joint's limit.
     *
     * @param joints Spherical links' clinical degree coordinates, each at its
     *   link's place in `bones`; null axes mean neutral.
     * @param root Optional finite rigid model-space placement with unit scale.
     * @returns A fresh list parallel to `bones` of independently owned world
     *   transforms; under a demand of some links, absent but for the requested
     *   links and their ancestors.
     * @throws {RangeError} For a value given to the wrong link type, a neutral
     *   or spherical value outside its limit, a non-rigid root or a world frame that finite binary64 rigid
     *   data cannot represent.
     */
    read(
      joints?: readonly (
        | Pick<IAutoMovieJointPose, "flexion" | "abduction" | "twist">
        | undefined
      )[],
      root?: IAutoMovieTransform,
    ): readonly (IAutoMovieTransform | undefined)[];

    /** Read authored scalar travels, with findings from limits, couplings and interlocks. */
    read(
      joints: readonly (Pick<IAutoMovieJointPose, "flexion" | "abduction" | "twist"> | undefined)[] | undefined,
      root: IAutoMovieTransform | undefined,
      travels: readonly (number | undefined)[],
      order: readonly number[],
    ): IScalarResult;
  }

  /** The placed links or the constraint that prevents this scalar sample. */
  export type IScalarResult = IAutoMovieResult<readonly (IAutoMovieTransform | undefined)[], IAutoMovieConstraintError, null>;
}
