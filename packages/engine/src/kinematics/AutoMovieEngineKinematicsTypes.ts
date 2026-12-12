import type {
  IAutoMovieConstraintError,
  IAutoMovieHingedArmArticulation,
  IAutoMovieHingedArmSwivel,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineHingedArmSwivel } from "./AutoMovieEngineHingedArmSwivel";

/** Independent, type-only contracts for AutoMovieEngineKinematics operations. */
export namespace AutoMovieEngineKinematicsTypes {
  /**
   * Inputs for the hinged two-bone articulation solver.
   *
   * The solver's props: the interface chain and target with the engine's
   * certificates and prepared geometry.
   */
  export interface IAutoMovieEngineKinematicsHingedArmArticulationProps<
    Branch = undefined,
  > extends Pick<IAutoMovieHingedArmArticulation.IProps, "excluded" | "near"> {
    /**
     * A seed the caller holds for a cold fit, a branch and swivel it chose for
     * a nearby target: never the answer by itself, only a legal candidate whose
     * exact deviation starts the bounded sweep's stop,
     * which keeps it only where the sweep's choice is legal and no worse than
     * it; read only with `bound`, never with `near`.
     */
    incumbent?: IAutoMovieSwivelSeed;

    /**
     * Score one candidate's bone-local root and mid rotations: `overshoot` is
     * the total ROM overshoot in degrees, compared first, and `deviation` the
     * effort tie-break, compared second. The caller owns the decomposition
     * convention and the rig's constraints. With `exact`, `deviation` is a
     * lower bound of the tie-break and `exact` gives it exactly: a caller whose
     * tie-break ends in a costly non-negative term passes the rest as the
     * bound, and the term is computed only for a comparison the bound cannot
     * decide. With `tie`, `tiebreak` is a second key: two deviations in one
     * bucket of width `tie` are one, and the lesser `tiebreak` decides (task
     * priority, Siciliano and Slotine 1991: the second objective only among the
     * first's optima), so `exact` need then be right only to its bucket. The
     * score and its lazy readers describe the same unchanged objective
     * throughout this synchronous solve. The candidate's swivel, degrees, and
     * its branch's own certificate (`certify`) are passed for a caller that
     * reads them.
     */
    score: (
      upper: IAutoMovieQuaternion,
      lower: IAutoMovieQuaternion,
      swivel: number,
      certified: ((swivel: number) => boolean) | undefined,
      branch: Branch,
    ) => IAutoMovieEngineKinematicsHingedArmArticulationPropsScoreResult;

    /**
     * Prepare what a bend branch gives every candidate of it, once a branch
     * (its mid joint's one rotation and what is read of it); `score` is given
     * it at each candidate. Absent, `score` is given `undefined`.
     */
    branch?: (
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
    ) => Branch;

    /**
     * Prepare a bend branch's certificate of its candidates, once a branch;
     * `score` reads it at each candidate's swivel.
     */
    certify?: (
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
    ) => (swivel: number) => boolean;

    /**
     * Given the root's bone-local rotation at a swivel on one bend branch,
     * degrees, and that branch's poser, a certified lower bound of the exact
     * `deviation` of every candidate at a swivel from `low` to `high` degrees.
     * The cold sweep tests a bound over a group before it bounds individual
     * brackets. It skips a group or bracket only when its whole interval
     * ranks strictly behind a legal candidate. With `tie`, this comparison
     * uses deviation buckets. The `minimum` certificate still tests the
     * sweep's first candidate before bounding. Without `bound`, the sweep
     * scores every admitted step when that certificate does not end it.
     */
    bound?: (
      upper: (swivel: number) => IAutoMovieQuaternion,
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
    ) => (low: number, high: number) => number;

    /**
     * Given a branch's poser, the closed-form start swivel, degrees: the pole
     * (mid joint toward the hint) or a term's own minimiser; null when none. A
     * cold fit with no `tie` or `minimum` searches from it
     * and returns a legal result that `met` accepts; otherwise the sweep
     * decides.
     */
    pole?: (
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
    ) => number | null;

    /**
     * Given a branch's poser, every swivel on it, degrees, at which a requested
     * term that only isolated swivels can meet is met (`AutoMovieEngineKinematics.prepareImmobileAxisSwivels`),
     * in closed form; null or none when the analysis does not apply. A cold fit
     * with no `tie` or `minimum` scores those candidates alone and returns the
     * best when it is legal and `met` accepts it; otherwise the pole start and
     * the sweep decide as without it.
     */
    closed?: (
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
    ) => readonly number[] | null;

    /**
     * Given a branch's poser and a swivel, degrees, the swivel to which a
     * requested term met over intervals of swivels continues the interval the
     * seed was admitted in, in closed form: the given swivel itself where it is
     * admissible; null where the analysis does not apply or that interval
     * vanished. A continued fit centres its search there.
     */
    nearest?: (
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
      swivel: number,
    ) => number | null;

    /**
     * Whether a pole-started result meets every requested term; absent,
     * legality alone decides.
     */
    met?: (upper: IAutoMovieQuaternion, lower: IAutoMovieQuaternion) => boolean;

    /**
     * Given a branch's poser, whether it is certain that no candidate on the
     * branch passes `met` (a certified lower bound of the requested term's miss
     * above its tolerance at every swivel). Where every branch is so certified,
     * a cold fit skips the pole start, whose result `met` would refuse, and the
     * sweep decides at once; omitted, nothing is certified.
     */
    unmet?: (
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
    ) => boolean;

    /**
     * Given a branch's root rotation by swivel, degrees, the swivels at which
     * each of the root joint's limits is least violated, in closed form
     * (`AutoMovieEngineKinematics.prepareBoxLeastSwivels`); null where the analysis does not apply. Read only by
     * a cold fit whose certified refusal (`excluded`) refuses every swivel of
     * every swept branch: no candidate is legal, and the least overshoot is
     * searched for locally from the best of these swivels instead of by the
     * sweep. A caller whose overshoot adds a term the root's limits do not
     * bound (an obstruction) omits it, since that term's least lies elsewhere.
     */
    least?: (
      upper: (swivel: number) => IAutoMovieQuaternion,
    ) => readonly number[] | null;

    /**
     * Called once with the answer's branch poser and swivel, degrees, before
     * the answer returns: a caller that reads its own closed forms at the
     * chosen swivel (the arc its requested end rotation is admitted in) reads
     * them there. Never called for a degenerate chain.
     */
    chosen?: (
      posed: (swivel: number) => AutoMovieEngineHingedArmSwivel.IPoseResult,
      swivel: number,
    ) => void;

    /**
     * Exact source/target geometry of the chain, point and hinge range
     * (`AutoMovieEngineHingedArmSwivel.prepare`).
     */
    prepared: IAutoMovieHingedArmSwivel.IPreparedTarget;
  }

  /** What a hinged two-bone solver is fixed to, at every target. */
  export interface IAutoMovieEngineKinematicsHingedArmArticulationFixed {
    /**
     * Whether `pole` is a place the law's own elbow search chose
     * (`IAutoMovieFitChainToTargetProps.placed`), authoritative as a hint is
     * not: a cold fit answers at the pole where it is legal and at the legal
     * swivel nearest it otherwise, on any branch; a continued fit walks from
     * its seed toward the pole and answers at the pole or at the edge of the
     * legal interval the seed lies in. Only where no swivel is legal does the
     * sweep decide. Read only with `pole`.
     */
    placed?: boolean;

    /**
     * Whether the score is the start's own term alone, so an unrefused start is
     * the answer.
     */
    direct?: boolean;

    /**
     * The positive width of the buckets two deviations are one in, the unit of
     * `deviation`, for a score with a second key (`tiebreak`); omitted,
     * deviations are compared exactly and `tiebreak` is not read.
     *
     * @exclusiveMinimum 0
     */
    tie?: number;

    /**
     * Certified global lower bounds of every actual score in this solve;
     * omission keeps the complete search. With no second key, only the original
     * first coarse candidate may stop early after both keys equal these bounds
     * exactly. The score and all raw inputs must already be admitted; this is a
     * mathematical certificate, not a reach or convergence tolerance.
     */
    minimum?: IAutoMovieEngineKinematicsHingedArmArticulationPropsMinimum;
  }

  /**
   * The minimum object of
   * {@link IAutoMovieEngineKinematicsHingedArmArticulationProps}.
   */
  export interface IAutoMovieEngineKinematicsHingedArmArticulationPropsMinimum {
    /** Certified lower bound of every score's ROM overshoot, degrees. */
    overshoot: number;
    /** Certified lower bound of every score's exact deviation. */
    deviation: number;
  }

  /**
   * Velocity records exchanged by native FK derivatives and mass reduction.
   *
   * One rigid frame's velocity in the resolved bones' common coordinate frame.
   * Angular and linear rates are simultaneous, with explicit zero vectors for a
   * producer-proven fixed frame. Admission belongs to propagation.
   */
  export interface IAutoMovieEngineKinematicsBoneRate {
    /** Velocity at the bone origin, common-frame metres per second. */
    linear: IAutoMovieVector3;

    /** World angular velocity, common-frame radians per second. */
    angular: IAutoMovieVector3;
  }

  /**
   * The FK root placement's instantaneous common-frame motion. Position is the
   * actual pose.root translation, or the common origin for null placement; the
   * derivative producer must independently prove its supplied rates.
   */
  export interface IAutoMovieEngineKinematicsRootRate extends IAutoMovieEngineKinematicsBoneRate {
    /** Reference point for linear velocity, common-frame metres. */
    position: IAutoMovieVector3;
  }

  /**
   * Numerical differential-equality outcomes without curve-admission flags.
   *
   * Actual solved relation and diagnostics, or the precise numerical refusal
   * category.
   */
  export type IAutoMovieEngineKinematicsSolveResolvedRateResult = IAutoMovieResult<
    IAutoMovieEngineKinematicsSolveResolvedRateSolved,
    IAutoMovieConstraintError,
    IAutoMovieEngineKinematicsSolveResolvedRateRefusal
  >;

  /** A named tagged refusal for invalid, singular, or unrepresentable systems. */
  export interface IAutoMovieEngineKinematicsSolveResolvedRateRefusal {
    /**
     * Unsupported means invalid/non-square inputs; singular is the existing LU
     * pivot gate; unrepresentable means arithmetic or diagnostics lost
     * finite/nonzero data.
     */
    type: "unsupported" | "singular" | "unrepresentable";
  }
  /**
   * All arrays are fresh; no returned diagnostic is a certified physical error
   * bound.
   */
  export interface IAutoMovieEngineKinematicsSolveResolvedRateSolved {
    /** Discriminant of a solved system. */
    type: "solved";
    /** Coordinate units/second, in the supplied Jacobian's column order. */
    velocity: number[];
    /** J*velocity-goalRate, in each original task row's units/second. */
    residual: number[];
    /** (J/rowScale)*velocity-goalRate/rowScale, in scaled row units/second. */
    scaledResidual: number[];
    /** ||A||inf times the computed inverse's infinity norm, A=J/rowScale; an estimate, not a certified upper bound. */
    conditionEstimate: number;
    /**
     * Computed ||A*computedInverse-I||inf, without a rigorous rounding
     * enclosure.
     */
    inverseDefect: number;
    /**
     * Max_i abs(originalResidual_i)/(abs(J)*abs(velocity)+abs(goalRate))_i;
     * exact 0/0 is represented by zero.
     */
    componentwiseBackwardError: number;
    /** ||scaledResidual||inf/(||A||inf\*||velocity||inf+||goalRate/rowScale||inf); exact 0/0 is zero. */
    normwiseBackwardError: number;
  }

  /**
   * The result of `score` of
   * `IAutoMovieEngineKinematicsHingedArmArticulationProps`.
   */
  export interface IAutoMovieEngineKinematicsHingedArmArticulationPropsScoreResult {
    /** Total ROM overshoot, degrees; compared first. */
    overshoot: number;

    /**
     * A certified lower bound of `overshoot`, degrees, known without reading
     * it. With it, `overshoot` may be a getter: the sweep reads it only where a
     * comparison cannot be decided without it or a legality test asks for it,
     * and the choice is the one reading every overshoot gives. Absent,
     * `overshoot` is read at once.
     */
    floor?: number;

    /**
     * Whether `overshoot` is above 0, where that is cheaper to learn than the
     * overshoot itself (an obstruction read only until its first excess). It
     * must agree with `overshoot > 0`; the sweep then reads the overshoot only
     * to rank two illegal candidates. Absent, legality is read off `overshoot`.
     */
    positive?: () => boolean;

    /**
     * Effort tie-break, compared second. With `exact`, a lower bound of the
     * tie-break rather than its value.
     */
    deviation: number;

    /**
     * Lazy exact tie-break, read only when the `deviation` bound cannot decide
     * a comparison. With a `tie`, it need be right only to its bucket.
     */
    exact?: () => number;

    /**
     * Lazy second key under a `tie`: the lesser value decides between
     * deviations in one bucket.
     */
    tiebreak?: () => number;
  }
}
