import { AutoMovieEngineKinematics } from "@automovie/engine";
import type { IAutoMovieConstraintError, IAutoMovieResolveBalanceOutcome, IAutoMovieResult } from "@automovie/interface";

/**
 * Prepare the balance outcome the engine decides from the impulse.
 * Parameter inputs: The body's centre, velocity, mass, the impulse, the
 * pendulum's length, the support, the reach, the margin and the step's swing.
 * Returns the outcome or finding for the first step's landing in seconds.
 */
export function prepareDecide(
  inputs: Omit<IAutoMovieResolveBalanceOutcome.IProps, "first">,
): (first: number) => IAutoMovieResult<IAutoMovieResolveBalanceOutcome.IOutcome, IAutoMovieConstraintError, null> {
  const { centre, velocity, impulse, at, support, ...fixed } = inputs;
  const decide: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieBalanceOutcome
  > = AutoMovieEngineKinematics.prepareResolveAutoMovieBalanceOutcome(fixed);
  return (first: number) =>
    decide({
      centre,
      velocity,
      impulse,
      ...(at === undefined ? {} : { at }),
      support,
      first,
    });
}
