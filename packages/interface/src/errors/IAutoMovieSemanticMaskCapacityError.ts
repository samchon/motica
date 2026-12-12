import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** The semantic declarations exceed one mask's capacity. */
export interface IAutoMovieSemanticMaskCapacityError
  extends IAutoMovieErrorBase<"semantic-mask", "capacity"> {
  /** Number of required entries. */
  readonly required: number;

  /** Largest supported entry count. */
  readonly limit: number;
}
