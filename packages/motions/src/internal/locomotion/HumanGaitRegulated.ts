import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDrillRegulation,
  IAutoMovieMotionHumanGait,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_DRILL_CADENCES } from "./HUMAN_DRILL_CADENCES";
import { HUMAN_GAIT_MARCH } from "./HUMAN_GAIT_MARCH";
import type { IHumanGaitRegulatedResult as IRegulatedResult } from "./IHumanGaitRegulatedResult";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A march's cadence and step in metres: its regulation's time and pace, or TC
 * 3-21.5's quick time.
 */
export function HumanGaitRegulated(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  params: IAutoMovieMotionHumanGait.IMarch,
): IAutoMovieResult<IRegulatedResult, IAutoMovieMotionError, null> {
  if (params.regulation === undefined)
    return { success: true, value: { cadence: HUMAN_GAIT_MARCH.cadence, step: HUMAN_GAIT_MARCH.step } };
  const row: IAutoMovieMotionHumanDrillRegulation =
    HUMAN_DRILL_CADENCES[params.regulation];
  const times: [string, number][] = Object.entries(row.times);
  const names: string[] = times.map(([name]: [string, number]): string => name);
  const time: string = params.time ?? names[0] ?? "";
  const cadence: number | undefined = times.find(
    ([name]: [string, number]): boolean => name === time,
  )?.[1];
  if (cadence === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "time",
      value: time,
      feasible: { kind: "alternatives", values: names },
      reason: `the ${params.regulation} regulation has no ${time} time`,
      fix: "march at one of the regulation's times",
    }]);
  return { success: true, value: { cadence, step: row.pace } };
}
