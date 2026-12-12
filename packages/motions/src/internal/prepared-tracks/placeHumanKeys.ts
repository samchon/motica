import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanKeyPlacement } from "./IHumanKeyPlacement";
import { placeHumanFittedKeys } from "./placeHumanFittedKeys";

/**
 * Place enough keys to keep a path within its evaluator's error bound, each
 * key its own second.
 */
export function placeHumanKeys(
  props: IHumanKeyPlacement,
): IAutoMovieResult<number[], IAutoMovieMotionError, number[] | null> {
  const placed: ReturnType<typeof placeHumanFittedKeys<number>> = placeHumanFittedKeys({
    type: "direct",
    times: props.times,
    fit: (time: number): number => time,
    error: (times: readonly number[]): ReturnType<IHumanKeyPlacement["error"]> =>
      props.error(times),
  });
  return placed.success
    ? { ...placed, value: placed.value.times }
    : { ...placed, value: placed.value?.times ?? null };
}
