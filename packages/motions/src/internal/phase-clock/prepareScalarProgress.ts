import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";

/** Flash and Hogan's minimum-jerk share or the linear share of an admitted nonzero span. */
export function prepareScalarProgress(
  { from, to, shape }: Omit<IAutoMovieMotionHumanPhases.IProgress, "value">,
): (value: number) => number {
  const length: number = to - from;
  const linear: boolean = shape === "linear";
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  return (value: number): number => {
    const u: number = Math.min(1, Math.max(0, (value - from) / length));
    return linear ? u : share(u);
  };
}
