import type {
  IAutoMovieComposition,
  IAutoMovieMotionHumanContinuation,
  IAutoMovieMotionHumanPerformance,
} from "@automovie/interface";

import { continuationCompile } from "../internal/continuation/continuationCompile";

/** Compile replacement motion while preserving the prepared source prefix. */
export namespace AutoMovieMotionHumanContinuation {
  /**
   * Rebuild an authored take with a replacement after complete action groups.
   * The provider supplies the same immutable input and deterministic registered
   * bindings as the saved take. The source reader owns seconds before the join.
   * The branch reader owns the join and later seconds on the same clock. Soft
   * props and physical airborne rotation require another route. Take-wide and
   * retained-action events keep their exact join time in the branch reader.
   *
   * @param input Admitted source take, with an outer sequence of action groups.
   * @param sourceTime Saved source second, strictly before the join.
   * @param retainedParts Number of complete outer sequence groups to preserve.
   * @param suffix Replacement composition made of untimed groups and intents.
   * @returns The original reader, branch reader and exact join second, or the
   *   findings and the original reader when it was prepared.
   */
  export function compile(
    input: IAutoMovieMotionHumanPerformance.IInput,
    sourceTime: number,
    retainedParts: number,
    suffix: IAutoMovieComposition,
  ): IAutoMovieMotionHumanContinuation.Outcome {
    return continuationCompile(input, sourceTime, retainedParts, suffix);
  }
}
