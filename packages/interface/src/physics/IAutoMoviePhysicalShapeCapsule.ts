import type { IAutoMoviePhysicalShape } from "./IAutoMoviePhysicalShape";

/** A capsule along local Y. */
export interface IAutoMoviePhysicalShapeCapsule
  extends IAutoMoviePhysicalShape.IBase {
  /** Capsule along local Y. */
  kind: "capsule";

  /**
   * Positive metres.
   *
   * @exclusiveMinimum 0
   */
  radius: number;

  /**
   * Nonnegative cylindrical half-length, metres.
   *
   * @minimum 0
   */
  halfLength: number;
}
