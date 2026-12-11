import type { IAutoMovieMotionHumanPour, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IFlow } from "./IFlow";
import { volumes } from "./volumes";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare the liquid balance of a pour instance's plan: the volume left in
 * each vessel and what overflowed, the transfer spread evenly from `flowStart`
 * to `flowEnd` and clamped outside them. The two instants come from the
 * instance's own clock, so it follows the instance's tempo.
 * Parameter params: The authored amounts the pour was planned with.
 * Parameter end: The pour instance's end, seconds.
 * Parameter flowing: The seconds of its `flowStart` and `flowEnd` from the
 * plan's start, when it has them.
 * Returns: The balance at a time from the plan's start: millilitres in both
 * vessels and the cumulative overflow.
 * When a volume is out of range, or the flow instants are missing or out of
 * order at the time read.
 */
export function preparePourLiquid(
  params: IAutoMovieMotionHumanPour.IParams,
  end: number,
  flowing: IFlow | undefined,
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPour.ILiquid, IAutoMovieMotionError, null> {
  const filled: ReturnType<typeof volumes> = volumes(params);
  if (!filled.success) return (): typeof filled => filled;
  const flow: IFlow | undefined =
    end <= 0 ||
    flowing === undefined ||
    flowing.start < 0 ||
    flowing.end <= flowing.start ||
    flowing.end > end
      ? undefined
      : flowing;
  const room: number = params.capacityMl - params.targetMl;
  return (t: number): IAutoMovieResult<IAutoMovieMotionHumanPour.ILiquid, IAutoMovieMotionError, null> => {
    if (flow === undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "time",
        value: t,
        reason: "liquid sampling needs ordered flow events from a pour plan",
        fix: "give action-relative seconds and the corresponding pour plan",
      }, t);
    const amount: number =
      params.transferMl *
      Math.max(0, Math.min(1, (t - flow.start) / (flow.end - flow.start)));
    const caught: number = Math.min(amount, room);
    return { success: true, value: {
      sourceMl: params.sourceMl - amount,
      targetMl: params.targetMl + caught,
      spillMl: amount - caught,
    } };
  };
}
