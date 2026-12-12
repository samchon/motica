import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Recipe-frame spherical pruning envelope. */
export interface IAutoMoviePruningEnvelopeSphere {
  /** Discriminator. */
  kind: "sphere";

  /** Centre in the recipe frame. */
  center: IAutoMovieVector3;

  /**
   * Strictly positive radius in metres.
   *
   * @exclusiveMinimum 0
   */
  radius: number;
}
