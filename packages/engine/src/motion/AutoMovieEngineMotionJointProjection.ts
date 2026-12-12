import type {
  IAutoMovieJointAxes,
  IAutoMovieJointPose,
  IAutoMovieJointRotationDomain,
  IAutoMoviePrepareJointRotationProjection,
  IAutoMovieRestFrame,
} from "@automovie/interface";

import { jointProjectionPrepare } from "../internal/motion-joint-projection/jointProjectionPrepare";
import type { AutoMovieEngineMotionWristChord } from "./AutoMovieEngineMotionWristChord";

/** Same-query access to the selected joint's already completed composition. */
export namespace AutoMovieEngineMotionJointProjection {
  /** Inputs used to prepare a joint rotation projection. */
  export interface IProps {
    /** The admitted clinical rotation domain. */
    domain: IAutoMovieJointRotationDomain;

    /** The joint's orthonormal clinical basis. */
    basis: IAutoMovieJointAxes;

    /** The authored joint rest frame, when available. */
    frame?: IAutoMovieRestFrame | undefined;

    /** The exact clamp used to admit a candidate joint pose. */
    clamp: (joint: IAutoMovieJointPose) => IAutoMovieJointPose;
  }

  /**
   * Prepare projection into a joint's clinical rotation domain.
   *
   * Pass bone-local rotations with parent and rest transforms removed.
   * The clamped inverse reading wins numerical ties where it remains optimal.
   * The objective uses the absolute quaternion dot, which orders rotations
   * by angle as in [Godot Quaternion::angle_to](https://github.com/godotengine/godot/blob/7c97c297793ce4711679491d34693a5719a79ebe/core/math/quaternion.cpp#L36).
   * A box with at most two mobile axes uses finite quaternion product
   * candidates. Coupled limits and other domains use a bounded
   * coordinate search, which can find a local optimum.
   *
   * The result's withQuaternion reader returns the same selected joint and
   * its raw composition. A foreign clamp keeps its props receiver and each
   * returned joint is copied before another candidate is tested.
   *
   * Swivel proposals for native two-axis boxes require actual ROM and FK
   * admission by the caller. A paired native wrist projector may also
   * expose a chord bound.
   */
  export function prepare(
    props: IProps,
  ): IAutoMoviePrepareJointRotationProjection.IProjector {
    return jointProjectionPrepare(props);
  }

  /** A paired projection carries its wrist chord bound. */
  export interface IChorded {
    /**
     * The squared angular lower bound owned by the exact paired callback: native
     * box ownership, zero rig twist and cardinal arcs are checked when it is
     * made with the projection. A foreign, wrapped or unsupported callback has
     * none.
     */
    readonly chord?: AutoMovieEngineMotionWristChord | undefined;
  }
}
