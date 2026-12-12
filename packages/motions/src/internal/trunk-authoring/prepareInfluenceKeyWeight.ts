import { AutoMovieEngineMotionStack } from "@automovie/engine";
import type { IAutoMovieMotionInfluence } from "@automovie/interface";

/**
 * A track's last interpolation key records the left limit of its weight.
 * A zero-length release holds the peak up to the cut. The playback window
 * remains half-open, so the neighbouring track owns the cut itself.
 */
export function prepareInfluenceKeyWeight(
  influence: IAutoMovieMotionInfluence,
): (t: number) => number {
  const weight: (t: number) => number = AutoMovieEngineMotionStack.prepareWeight(influence);
  const { start, end, fall, peak }: IAutoMovieMotionInfluence = influence;
  return fall === 0 && end > start
    ? (t: number): number => t === end ? peak : weight(t)
    : weight;
}
