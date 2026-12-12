import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import type { IClimbStairsStepValues } from "./plan-human-climb/IClimbStairsStepValues";
import { climb } from "./plan-human-climb/climb";

/**
 * The climb's motion: its root, trunk, legs and arms over the whole act, the
 * feet's plant windows, the rail's grip window and the steps' events, less
 * those the phases name.
 * @param context The occurrence's context.
 * @param props The flight, the pattern, the lead, the prop and the rail.
 * @param values The defaults read.
 * @returns The plan.
 * When the flight refuses the stairs, or the rail is absent or out of reach.
 */
export function planHumanClimb<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IClimb<Instant>,
  values: IClimbStairsStepValues,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const planned: ReturnType<typeof climb<Instant>> = climb(context, props, values);
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (placed.value === null) return noHumanMotionValue(placed);
  const plan: IHumanPlan = placed.value;
  const own: readonly string[] = props.phases
    .events()
    .map((event: IAutoMovieMotionEvent): string => event.name);
  const value: IHumanPlan = {
    ...plan,
    events: plan.events.filter(
      (event: IAutoMovieMotionEvent): boolean => !own.includes(event.name),
    ),
  };
  return { ...placed, value };
}
