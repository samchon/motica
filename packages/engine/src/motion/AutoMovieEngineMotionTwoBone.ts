import type {
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareTwoBonePlacement } from "../internal/motion-chain/prepareTwoBonePlacement";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * Places a two-bone limb, such as an arm, a leg or a boom, so its end meets a
 * target, in closed form.
 *
 * Use it at every sample for a limb that has a goal. For a longer chain use
 * `AutoMovieEngineMotionChain.prepareReach`. For a swivel chosen against joint limits
 * use `AutoMovieEngineHingedArmSwivel`.
 *
 * Skill and seed change nothing here.
 */
export namespace AutoMovieEngineMotionTwoBone {
  /** A limb prepared for many targets. */
  export interface IJob {
    /** The mid joint's place in the root joint's frame, metres. */
    mid: IAutoMovieVector3;

    /** The end's place in the mid joint's frame, metres. */
    end: IAutoMovieVector3;

    /** Unit mid-local hinge axis. A positive turn opens the bend. */
    hinge: IAutoMovieVector3;

    /** The limb's pose before the job, which a weight below 1 blends from. */
    base: IBase;
  }

  /** The limb's articulations before the job. */
  export interface IBase {
    /** The root joint's unit local rotation. */
    root: IAutoMovieQuaternion;

    /** The mid joint's unit local rotation. */
    mid: IAutoMovieQuaternion;
  }

  /** One placement of a prepared limb. */
  export interface ITarget {
    /** The root joint's parent frame with its rest applied, world metres. */
    parent: IAutoMovieRigidTransform;

    /** The end's target, world metres. */
    target: IAutoMovieVector3;

    /** The world direction the limb bends toward, nonzero. */
    pole: IAutoMovieVector3;

    /** Degrees turned about the line from root to target; 0 when absent. */
    twist?: number;

    /** The share of maximum hinge reach where softening starts. Defaults to 1. */
    soften?: number;

    /** Blend weight for each joint correction, normalized after interpolation. */
    weight?: number;
  }

  /** A placed limb. */
  export interface IPlaced {
    /** The root joint's local rotation. */
    root: IAutoMovieQuaternion;

    /** The mid joint's local rotation. */
    mid: IAutoMovieQuaternion;

    /**
     * True at full weight when the target is past the folded radius and at or
     * before the softening onset.
     */
    reached: boolean;

    /** Metres from the end to the target. */
    residual: number;
  }

  /** A limb ready to place. */
  export interface IPrepared {
    /** Places the limb on one target. */
    at: (target: ITarget) => IPlaced;
  }

  /** Why a limb is refused. */
  export type RefusalKind = "length" | "hinge";

  /**
   * Prepare the fixed span and pose of a two-bone limb once.
   *
   * Each target costs at most one law-of-cosines solve. Softening pulls the
   * target toward the root before the hinge span determines the bend. At or
   * beyond either end of the span, the bend uses that endpoint's hinge angle.
   * The shortest aim supplies the bend plane when the target runs along the
   * pole. A target at the root only bends the hinge.
   *
   * Soften and weight clamp to [0, 1] and default to 1. Below full weight,
   * each shortest correction blends from identity by normalized linear
   * interpolation. At zero weight the job returns the base rotations.
   *
   * Joint limits are not read: project the result with
   * `AutoMovieEngineMotionJointProjection`.
   *
   * @see {@link https://github.com/guillaumeblanc/ozz-animation/blob/744eb9d99f606eda849acb0b1204f7a3dc20bca1/src/animation/runtime/ik_two_bone_job.cc | ozz-animation IKTwoBoneJob, MIT}
   *
   * @param job The limb and its pose before the job.
   * @returns The limb or a `length` refusal at `mid` or `end` for a zero-length
   *   bone. A `hinge` refusal identifies an axis unable to change the span.
   */
  export function prepare(
    job: IJob,
  ): IAutoMovieResult<IPrepared, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareTwoBonePlacement(job));
  }
}
