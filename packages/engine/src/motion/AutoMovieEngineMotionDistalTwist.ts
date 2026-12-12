import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieQuaternion,
  IAutoMovieSolveDistalTwist,
} from "@automovie/interface";

import { distalTwistPrepare } from "../internal/motion-distal-twist/distalTwistPrepare";
import { distalTwistPrepareSolve } from "../internal/motion-distal-twist/distalTwistPrepareSolve";
import { distalTwistPrepareWithProjection } from "../internal/motion-distal-twist/distalTwistPrepareWithProjection";
import { AutoMovieEngineKinematicsJointRotation } from "../kinematics/AutoMovieEngineKinematicsJointRotation";
import type { AutoMovieEngineMotionJointProjectionPairReader } from "./AutoMovieEngineMotionJointProjectionPairReader";
import type { AutoMovieEngineMotionJointProjectionReader } from "./AutoMovieEngineMotionJointProjectionReader";

/**
 * Fixed-source effector readers and one solve's paired candidate/result
 * records.
 */
export namespace AutoMovieEngineMotionDistalTwist {
  /**
   * Prepare a bounded distal twist solve.
   *
   * The lower joint's twist composes last. Removing the placed effector
   * base and lower articulation gives the demand on the effector.
   * [Tolani, Goswami and Badler (2000), section 3.2](https://www.ambarish.com/paper/Tolani_Goswami_Badler_IK.pdf)
   * use this factorization and first-order trigonometric equations to constrain
   * a rotational family.
   * The candidate law uses the effector's clinical-zero twist roots, the
   * lower twist limits and a start from the current articulation.
   *
   * Each candidate is ranked by the displayed rotation after the effector
   * projection. Without a reference, ties favor the twist nearest the start.
   * With a reference, the clamped reference starts the solve. The result
   * stays in its basin and moves only as far as the angular error band requires.
   */
  export function prepareSolve(
    props: IBody,
  ): (request: IRequest) => IAutoMovieJointPose {
    return distalTwistPrepareSolve(props);
  }

  /**
   * A candidate's exact local demand and raw displayed effector articulation.
   *
   * The local demand and selected articulation belong to the same actual query
   * under fixed basis/rest/domain/clamp dependencies. The joint is copied in
   * clinical degrees and the quaternion remains raw, preserving final display's
   * normalization boundary. No score or approximate key replaces the original
   * demand.
   */
  export interface IProjection {
    /** Normalized local target used by that candidate's actual projector query. */
    local: IAutoMovieQuaternion;

    /**
     * Actual selected effector articulation in clinical degrees, copied for
     * this result.
     */
    joint: IAutoMovieJointPose;

    /** Its selected raw articulation, before the score's normalization. */
    quaternion: IAutoMovieQuaternion;
  }

  /**
   * The selected lower joint paired with its completed effector projection.
   *
   * This joint is the lower articulation; projection.joint is the effector.
   * Both describe the same bounded-search winner. A paired solve always scores
   * its start, so projection is required, and consumers recompute their actual
   * demand from the selected lower clamp before reuse.
   */
  export interface IResult {
    /** Selected clamped mid joint, with the ordinary entry's ownership. */
    joint: IAutoMovieJointPose;

    /** Actual selected-candidate projection, retained from the bounded search. */
    projection: IProjection;
  }

  /**
   * Prepare the distal twist solve with the winning effector projection.
   *
   * The paired query returns the actual local demand and raw composition.
   * Reuse it only for a component-identical local demand under the same
   * basis, frame, domain and clamp.
   */
  export function prepareWithProjection(
    props: IBody,
  ): (request: IRequest) => IResult {
    return distalTwistPrepareWithProjection(props);
  }

  /** The interface contract (`IAutoMovieSolveDistalTwist.IZero`). */
  export type IZero = IAutoMovieSolveDistalTwist.IZero;

  /** The interface contract (`IAutoMovieSolveDistalTwist.IPrepared`). */
  export type IPrepared = IAutoMovieSolveDistalTwist.IPrepared;

  /** Prepare the effector axes and clinical-zero twist of a fixed base. */
  export function prepare(
    props: Pick<
      IBody,
      "effectorRest" | "effectorBasis" | "effectorFrame"
    >,
  ): IPrepared {
    return distalTwistPrepare(props);
  }

  /**
   * What every solve of one chain shares: the interface demand's fixed inputs,
   * with the readers and projectors an operation prepared once for this same
   * chain.
   */
  export interface IBody
    extends Pick<
      IAutoMovieSolveDistalTwist.IProps,
      | "lowerBasis"
      | "lowerFrame"
      | "effectorRest"
      | "effectorBasis"
      | "effectorFrame"
      | "skeleton"
      | "clamps"
    > {
    /** The mid bone. */
    lower: AutoMovieHumanoidBone;

    /** The effector bone. */
    effector: AutoMovieHumanoidBone;

    /**
     * The inverse of `effectorRest`, already computed; absent, the solve
     * inverts it.
     */
    effectorRestInverse?: IAutoMovieQuaternion;

    /**
     * The effector's clinical projection of a raw rotation; absent, the solve
     * prepares it from the effector's basis and frame.
     */
    projectEffector?: AutoMovieEngineMotionJointProjectionReader;

    /**
     * The same projection paired with its raw quaternion; absent, the prepared
     * projector's own paired reader is used.
     */
    projectEffectorWithQuaternion?: AutoMovieEngineMotionJointProjectionPairReader;

    /**
     * The mid bone's prepared clinical composition on its basis; absent, the
     * solve prepares it.
     */
    composeLower?: AutoMovieEngineKinematicsJointRotation.IComposer;

    /**
     * The effector's fixed-source readers (`prepare`); absent, the solve
     * prepares them.
     */
    preparedEffector?: IPrepared;
  }

  /** One solve's request: the interface demand's live inputs. */
  export interface IRequest
    extends Pick<
      IAutoMovieSolveDistalTwist.IProps,
      "joint" | "effector" | "above" | "rotation" | "reference"
    > {
    /**
     * Placed lower-to-effector rotation before the effector's articulation.
     * Supply it when intermediate joints vary between poses. Omission uses
     * the prepared rest rotation and its inverse.
     */
    effectorBaseRotation?: IAutoMovieQuaternion;

    /**
     * The mid bone's articulated rotation at `joint`; absent, it is composed
     * from the joint.
     */
    readArticulated?: () => IAutoMovieQuaternion;

    /**
     * The mid bone's rotation with its twist removed; absent, it is composed
     * from the joint.
     */
    readUntwisted?: () => IAutoMovieQuaternion;

    /**
     * The held effector rotation in the mid bone's articulated frame.
     * Omission composes the effector base with its current articulation.
     */
    readHeldRotation?: () => IAutoMovieQuaternion;

    /** The inverse of a held rotation; absent, the solve inverts it. */
    readHeldInverse?: (heldRaw: IAutoMovieQuaternion) => IAutoMovieQuaternion;
  }
}
