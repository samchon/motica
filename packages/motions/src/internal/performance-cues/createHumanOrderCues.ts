import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCue,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Write preparatory and execution words in film order, refusing overlapping commands. */
export function createHumanOrderCues(
  orders: readonly IAutoMovieMotionHumanCue.IOrder[],
): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, IAutoMovieScheduleCue[] | null> {
  const track: IAutoMovieScheduleCue[] = [];
  const indices: number[] = orders
    .map((_, index: number): number => index)
    .sort((a: number, b: number): number => orders[a]!.time - orders[b]!.time);
  let before: IAutoMovieMotionHumanCue.IOrder | undefined;
  for (const index of indices) {
    const order: IAutoMovieMotionHumanCue.IOrder = orders[index]!;
    if (order.caution !== undefined) {
      if (order.caution <= 0)
        return refused(index, `The command ${order.word}'s preparatory word comes ${order.caution} s before it; a positive time is expected`);
      const caution: number = order.time - order.caution;
      if (caution < 0)
        return refused(index, `The command ${order.word}'s preparatory word would fall at ${caution.toFixed(3)} s, before the film begins`, caution);
      if (before !== undefined && caution <= before.time)
        return refused(index, `The command ${order.word}'s preparatory word at ${caution.toFixed(3)} s falls at or before the word of execution of ${before.word} at ${before.time.toFixed(3)} s`, caution);
      track.push({ name: `${order.word}Caution`, time: caution });
    }
    track.push({ name: order.word, time: order.time });
    before = order;
  }
  return { success: true, value: track };

  function refused(
    index: number,
    reason: string,
    time?: number,
  ): IAutoMovieResult.IFailure<IAutoMovieScheduleCue[] | null, IAutoMovieMotionError> {
    return {
      success: false,
      value: track.length === 0 ? null : track,
      errors: [toHumanMotionError({
        kind: "parameter",
        axis: `orders[${index}].caution`,
        value: orders[index]!.caution,
        reason,
        fix: "place the caution after any previous order and before this order's execution, at a nonnegative film second",
      }, time)],
    };
  }
}
