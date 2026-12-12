import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Static spherical exclusion volume. */
export interface IAutoMovieSoftColliderSphere {
  /** Discriminator. */
  kind: "sphere";

  /** Stable collider identity within the domain. */
  id: string;

  /** World centre. */
  center: IAutoMovieVector3;

  /**
   * Strictly positive radius in metres.
   *
   * @exclusiveMinimum 0
   */
  radius: number;
}
