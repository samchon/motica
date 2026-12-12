import type {
  IAutoMovieErrorFeasible,
  IAutoMovieMotionError,
} from "@automovie/interface";

/** Authored and measured facts available when a motion cannot be prepared. */
export interface IHumanMotionFinding {
  /** The affected performer or entity when known. */
  performer?: string;

  /** The affected action when known. */
  act?: string;

  /** The affected action's occurrence in the chain when known. */
  instance?: number;

  /** The rule that did not admit the requested motion. */
  kind: IAutoMovieMotionError["kind"];

  /** The arm group the law identifies, when applicable. */
  group?: number;

  /** The upstream finding when a placed action inherits a refusal. */
  source?: IAutoMovieMotionError["source"];

  /** Solver termination that prevented a trajectory refinement. */
  quadratic?: IAutoMovieMotionError.IQuadraticTermination;

  /** The authored or measured field. */
  axis: string;

  /** The value given or measured. */
  value: unknown;

  /** Accepted inputs when the motion determines them. */
  feasible?: IAutoMovieErrorFeasible | null;

  /** Why the requested motion was not admitted. */
  reason: string;

  /** What the author can change. */
  fix: string;
}
