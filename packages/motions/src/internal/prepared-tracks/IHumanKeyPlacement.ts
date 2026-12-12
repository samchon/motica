import type { IHumanFittedKeyPath } from "./IHumanFittedKeyPath";

/**
 * A path's keys to place.
 */
export interface IHumanKeyPlacement {
  /** The seconds that must be keys, increasing, at least two. */
  times: readonly number[];

  /**
   * The curve the evaluator reads through keys at these seconds, as its error
   * at a second in shares of its bound; 1 or less is within it.
   */
  error(times: readonly number[]): ReturnType<IHumanFittedKeyPath<number>["error"]>;
}
