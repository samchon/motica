import type {
  IAutoMovieErrorRange,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type {
  AutoMovieMotionHumanLocomotion,
} from "../../locomotion/AutoMovieMotionHumanLocomotion";
import { TRAVEL_STAND_AT_END } from "./TRAVEL_STAND_AT_END";
import { retainHumanTravelClock } from "./retainHumanTravelClock";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Plan both route legs and hold the intermediate stance until departure. */
export function prepareHumanRouteWithStop(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.IRouteWithStop>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { stop, firstSeconds, secondSeconds, ...route }: AutoMovieMotionHumanLocomotion.IRouteWithStop =
    context.params;
  const range: IAutoMovieErrorRange = { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" } as const;
  const first: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange("firstSeconds", firstSeconds, range);
  const second: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange("secondSeconds", secondSeconds, range);
  if (!first.success || !second.success)
    return {
      success: false,
      value: null,
      errors: [...(first.success ? [] : first.errors), ...(second.success ? [] : second.errors)],
    };
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "first" | "resume" | "end"
  >, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "first", length: firstSeconds, fixed: true, event: false },
        { name: "resume", length: secondSeconds, fixed: true },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, first, second);
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "first" | "resume" | "end"
  > = clock.value;
  const travel: ReturnType<typeof AutoMovieMotionHumanBase.travel> = AutoMovieMotionHumanBase.travel(context, {
    ...route,
    phases,
    start: "start",
    end: "end",
    pass: { target: stop, time: "resume" },
  });
  return prepareHumanSupportedAction(
    context,
    phases,
    withContactWarnings(retainHumanTravelClock(travel, phases.end), first, second, clock),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =>
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      interrupts: TRAVEL_STAND_AT_END,
      decisive: "arrive",
      phases,
      base,
      parts: [],
    }));
}
