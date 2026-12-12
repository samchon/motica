import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMoviePhysicalJoint } from "./IAutoMoviePhysicalJoint";

/**
 * Choice of one support fit among candidates fitted from different seeds. The
 * chosen candidate is returned by identity, with any caller-specific fields.
 */
export namespace IAutoMovieChoosePhysicalSupportFit {
  /**
   * Candidates ranked by residual admission, then by joint-angle continuity.
   *
   * A warm seed keeps continuity but can trap the fit in a poor local solution
   * that every later replan inherits. An authored seed restarts from the
   * declared posture. A fit is admissible when its largest residual meets
   * `tolerance`. Among admissible fits, the one closest to `reference` by
   * summed squared joint rotation angle wins. Without an admissible fit, the
   * smallest residual wins. Ties keep the earlier candidate, so list the
   * authored-seed fit first.
   */
  export interface IInput<Fit extends ICandidate> {
    /**
     * Nonempty candidates in tie-break order.
     *
     * @minItems 1
     */
    candidates: readonly Fit[];

    /** The fit's own residual tolerance, metres. */
    tolerance: number;

    /** Completed fitted placements at the replan boundary, if any. */
    reference?: Readonly<Record<string, IAutoMovieRigidTransform>>;

    /** Joints whose rotations measure continuity. */
    joints: readonly IAutoMoviePhysicalJoint[];
  }

  /** The fields of a support fit that the choice reads. */
  export interface ICandidate {
    /** Candidate world bone poses, returned with the chosen candidate. */
    targets: Readonly<Record<string, IAutoMovieRigidTransform>>;

    /** Nonnegative error per goal, metres; empty means zero error. */
    residuals: Readonly<Record<string, number>>;
  }
}
