import type {
  IAutoMovieError,
} from "@automovie/interface";

/**
 * Why the packages refused a take, including any located SDK findings.
 *
 * Package refusals retain their original text. A missing prepared action has
 * kind `dependency` and names the action. Other runtime errors have kind
 * `error`.
 */
export interface IPlaygroundRefusal {
  /** The refusal's class, `dependency` for a missing action, or `error`. */
  kind: string;

  /** The message, verbatim. */
  message: string;

  /** The performer who was to act; empty when unknown. */
  performer: string;

  /** The action refused; empty when unknown. */
  act: string;

  /**
   * Which occurrence of that action in the performer's chain, from 1; 0 when unknown.
   *
   * @minimum 0
   * @multipleOf 1
   */
  instance: number;

  /** The axis at fault; empty for an error. */
  axis: string;

  /** The value given on that axis. */
  value: unknown;

  /** What the axis accepts, as the package describes it; null when it names nothing. */
  feasible: string | null;

  /** The values that would have been accepted, when the axis takes a closed set; the editor offers each as a fix. */
  alternatives: string[];

  /** One sentence naming what to change; empty for an error. */
  fix: string;

  /** The SDK's located findings when preparation returned a failed result. */
  errors?: readonly IAutoMovieError[];

  /** Non-blocking findings emitted alongside a failed preparation. */
  warnings?: readonly IAutoMovieError[];

  /**
   * Where a runtime error of kind `error` was thrown, as its stack reads, for
   * the bake and scene reports; absent for a refusal, a missing action and a
   * thrown value that is not an `Error`.
   */
  stack?: string;
}
