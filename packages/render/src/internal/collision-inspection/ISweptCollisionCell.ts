import type { IAutoMovieSweptCapsuleCollision } from "@automovie/interface";

/**
 * A source-certified motion cell between two named parts.
 */
export interface ISweptCollisionCell {
  /**
   * The two part paths.
   */
  readonly paths: readonly [string, string];
  /**
   * The Engine cell, without the depth the layer's windows decide.
   */
  readonly props: Omit<IAutoMovieSweptCapsuleCollision.IProps, "maxPenetration">;
  /**
   * Film seconds minus layer seconds.
   */
  readonly filmOffset: number;
}
