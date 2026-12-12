import type {
  IAutoMovieConstraintError,
  IAutoMovieErrorRange,
} from "@automovie/interface";

/** A named physical or numeric constraint reported by an engine kernel. */
export interface IAutoMovieEngineKernelError<Cause extends string = string>
  extends IAutoMovieConstraintError {
  /** The condition diagnosed by the kernel. */
  readonly cause: Cause;

  /** The kernel's addressed input or measured axis. */
  readonly axis: string;

  /** The observed input or computed measurement. */
  readonly value: number;

  /** The numeric repair range when the operation can provide one. */
  readonly feasible: IAutoMovieErrorRange | null;
}
