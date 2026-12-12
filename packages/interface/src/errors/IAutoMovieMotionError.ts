import type { IAutoMovieArchetypeError } from "./IAutoMovieArchetypeError";
import type { IAutoMovieConstraintError } from "./IAutoMovieConstraintError";
import type { IAutoMovieErrorFeasible } from "./IAutoMovieErrorFeasible";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";
import type { IAutoMovieGeometryError } from "./IAutoMovieGeometryError";
import type { IAutoMovieRouteError } from "./IAutoMovieRouteError";
import type { IAutoMovieScheduleCallbackError } from "./IAutoMovieScheduleCallbackError";
import type { IAutoMovieScheduleError } from "./IAutoMovieScheduleError";
import type { IAutoMovieTrajectoryIntegrationError } from "./IAutoMovieTrajectoryIntegrationError";

/** An unrealized performer or entity action, or a finding about its motion. */
export interface IAutoMovieMotionError
  extends IAutoMovieErrorBase<"motion", IAutoMovieMotionError.Kind> {
  /** The performer or entity id. Empty for a law called without either. */
  readonly performer: string;

  /** Name of the affected action. */
  readonly act: string;

  /** One-based occurrence in the performer's chain. Zero for an unscheduled law. */
  readonly instance: number;

  /** Action parameter or composition axis that produced the finding. */
  readonly axis: string;

  /** Feasible inputs, or null when the law has no feasible range or list. */
  readonly feasible: IAutoMovieErrorFeasible | null;

  /** Arm group that the law identifies, when applicable. */
  readonly group?: number;

  /** The upstream finding when a placed action inherits a refusal. */
  readonly source?:
    | IAutoMovieArchetypeError
    | IAutoMovieConstraintError
    | IAutoMovieGeometryError
    | IAutoMovieMotionError
    | IAutoMovieRouteError
    | IAutoMovieScheduleCallbackError
    | IAutoMovieScheduleError
    | IAutoMovieTrajectoryIntegrationError;

  /** Solver termination that prevented a trajectory refinement. */
  readonly quadratic?: IAutoMovieMotionError.IQuadraticTermination;
}

/** Categories of a motion finding. */
export namespace IAutoMovieMotionError {
  /** The numerical termination and its original diagnostic. */
  export interface IQuadraticTermination {
    /** Why no step was returned. */
    readonly status: IAutoMovieConstraintError.QuadraticStatus;

    /** Findings from the solver or its admitted bounds. */
    readonly errors: readonly IAutoMovieConstraintError[];
  }

  /**
   * The classes of refusal, each repaired at a different place:
   *
   * - `parameter`: a value outside what the action accepts; change the value.
   * - `reach`: a target, site or support the body cannot reach from where it is;
   *   move the target, come nearer, or let the body lean or step.
   * - `affordance`: a prop, a point or a grip that is missing or already held;
   *   name one that exists or release the hand.
   * - `channel`: two movements claim one body part at one time; give one of them
   *   another part or another time.
   * - `cut`: an action is cut where its law declares no window; cut inside a
   *   declared window.
   * - `participant`: a performer, a partner's action or an anchor the action
   *   reads is absent; add it or place it earlier.
   * - `base`: the state the action is entered from does not allow it (the feet,
   *   the seat, the heading); change what precedes it.
   * - `rule`: the placed performance breaks a production rule it was given.
   */
  export type Kind =
    | "parameter"
    | "reach"
    | "affordance"
    | "channel"
    | "cut"
    | "participant"
    | "base"
    | "rule";
}
