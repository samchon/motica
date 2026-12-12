import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanWalkTiming } from "./IHumanWalkTiming";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/**
 * The step times an entrained walk keeps. Walkers holding hands fall into
 * step (Zivotofsky and Hausdorff 2007, J NeuroEng Rehabil 4:28), so each step
 * lifts at the partner's toe-off and lands at its heel strike of the same
 * index, counted from the partner's first toe-off. The partner must walk:
 * each foot lands before the next one lifts.
 */
export function entrainedTiming(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  partner: IAutoMovieMotionHumanPreparedPart,
  steps: number,
): IAutoMovieResult<IHumanWalkTiming, IAutoMovieMotionError, null> {
  const lifts: number[] = [];
  const lands: number[] = [];
  for (const { name, time } of [...partner.events].sort(
    (a: IAutoMovieMotionEvent, b: IAutoMovieMotionEvent): number => a.time - b.time,
  )) {
    const event: RegExpExecArray | null = /^(?:left|right)(ToeOff|HeelStrike)\d+$/.exec(name);
    if (event !== null) (event[1] === "ToeOff" ? lifts : lands).push(time);
  }
  if (lifts.length !== steps || lands.length !== steps)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "entrain",
      value: Math.min(lifts.length, lands.length),
      feasible: null,
      reason: `the partner's walk takes ${Math.min(lifts.length, lands.length)} steps and this walk ${steps}`,
      fix: "give both walks ways and strides that take the same number of steps",
    }]);
  if (
    lifts.some(
      (lift: number, i: number): boolean =>
        !(lift < lands[i]!) || (i + 1 < steps && !(lands[i]! < lifts[i + 1]!)),
    )
  )
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "entrain",
      value: lifts.length,
      feasible: null,
      reason: "the partner's toe-offs and heel strikes do not alternate as a walk's",
      fix: "entrain to a complete walk from rest to rest",
    }]);
  const opening: number = lifts[0]!;
  return {
    success: true,
    value: {
      lifts: lifts.map((lift: number): number => lift - opening),
      lands: lands.map((land: number): number => land - opening),
    },
  };
}
