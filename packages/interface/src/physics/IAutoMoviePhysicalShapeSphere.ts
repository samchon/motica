import type { IAutoMoviePhysicalShape } from "./IAutoMoviePhysicalShape";

/** A solid sphere. */
export interface IAutoMoviePhysicalShapeSphere
  extends IAutoMoviePhysicalShape.IBase {
  /** Solid sphere. */
  kind: "sphere";

  /**
   * Positive metres.
   *
   * @exclusiveMinimum 0
   */
  radius: number;
}
