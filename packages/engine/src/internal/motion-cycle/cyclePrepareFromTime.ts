import type { IAutoMovieMotionCycle, IAutoMovieResult } from "@automovie/interface";

import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import { prepareCycle } from "./prepareCycle";
import { refuseCycle } from "./refuseCycle";

/**
 * Prepare a constant-frequency cycle on the caller's clock.
 */
export function cyclePrepareFromTime(
  props: IAutoMovieMotionCycle.ITime,
): IAutoMovieResult<IAutoMovieMotionCycle.IPlanned, TimeError, null> {
  const { frequency, start }: IAutoMovieMotionCycle.ITime = props;
  const errors: TimeError[] = [];
  if (frequency <= 0)
    errors.push(...refuseCycle("frequency", "frequency", frequency, `frequency ${frequency} is not positive`,
      "give a positive frequency", { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "Hz" }).errors);
  const end: number = props.end ?? Infinity;
  if (end <= start)
    errors.push(...refuseCycle("end", "end", end, `the end ${end} s does not follow the start ${start} s`,
      "give an end second after the start or omit it for an open cycle",
      { kind: "range", minimum: start, maximum: null, open: "minimum", unit: "s" }).errors);
  const offset: number = props.offset ?? 0;
  if (errors.length > 0) return { success: false, value: null, errors };
  const last: number = offset + frequency * (end - start);
  const period: number = 1 / frequency;
  const value = prepareCycle(props.name, offset, props.footfalls ?? [], {
    turns: (t: number): number =>
      t < start ? offset : offset + frequency * (Math.min(t, end) - start),
    period: (t: number): number => start <= t && t < end ? period : Infinity,
    when: (turns: number): number => {
      if (turns <= offset) return start;
      if (turns > last) return Infinity;
      if (turns === last) return end;
      return start + (turns - offset) / frequency;
    },
  });
  return { success: true, value };
}

type TimeError = IAutoMovieEngineKernelError<"frequency" | "end">;
