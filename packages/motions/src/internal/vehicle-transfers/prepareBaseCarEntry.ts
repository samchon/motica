import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTravelCar,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { humanTravelCarGetIn } from "./humanTravelCarGetIn";

/**
 * Plan the leg-first car entry once and lay its support events on the
 * action's clock.
 */
export function prepareBaseCarEntry(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTravelCar.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IPreparedCarEntry, IAutoMovieMotionError, ICarEntryFallback | null> {
  const planned = readHumanValidation(context, () => humanTravelCarGetIn.plan({ ...context, params: props }));
  if (!planned.success) return planned;
  const result: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned.value, context);
  const action = result.value;
  if (action === null) return noHumanMotionValue(result);
  const motion: IHumanPlan = action;
  const base: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan(motion);
  if (!result.success) return { ...result, value: { base, end: motion.end } };
  const at = (name: string): number =>
    motion.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === name,
    )!.time;
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"stand" | "pivot" | "leadIn" | "seated", "swung">> = AutoMovieMotionHumanPhases.sequenceResult<
      "stand" | "pivot" | "leadIn" | "seated",
      "swung"
    >(context, {
      phases: [
        {
          name: "stand",
          length: { type: "at", time: at("pivot") },
          event: false,
        },
        { name: "pivot", length: { type: "at", time: at("leadIn") } },
        { name: "leadIn", length: { type: "at", time: at("seated") } },
        { name: "seated", length: { type: "at", time: motion.end } },
      ],
      names: { end: "swung" },
    });
  return withContactWarnings(timing.success
    ? { ...timing, value: { phases: timing.value, base } }
    : { ...timing, value: { base, end: motion.end } }, result);
}

interface ICarEntryFallback {
  end: number;
  base: IAutoMovieMotionHumanPreparedPart;
}
