import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanUseTool,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlanOver } from "../action-preparation/IHumanPlanOver";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { motionHumanToolCycles } from "./motionHumanToolCycles";

/** Prepare the one-handed tool cycles with their own clock and cut windows. */
export function useTool(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanUseTool.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const planned: ReturnType<typeof motionHumanToolCycles> = motionHumanToolCycles(
    context,
  );
  const plan: IAutoMovieMotionHumanActionPlan | null = planned.value;
  if (plan === null) return noHumanMotionValue(planned);
  const resolved: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (resolved.value === null) return noHumanMotionValue(resolved);
  const motion: typeof resolved.value = resolved.value;
  const side: AutoMovieHumanSide | undefined = plan.wields?.side;
  const over: IHumanPlanOver | undefined =
    context.carrier === undefined || side === undefined
      ? undefined
      : {
          name: "tool",
          channels: [`${side}Hand`, `${side}Arm`],
          start: 0,
          end: motion.end,
        };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"work">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [{ name: "work", length: motion.end, fixed: true, event: false }],
  });
  const warnings: IAutoMovieMotionError[] = [...(resolved.warnings ?? []), ...(clock.warnings ?? [])];
  if (!clock.success) return {
    ...clock,
    errors: resolved.success ? clock.errors : [...resolved.errors, ...clock.errors],
    warnings,
  };
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { ...clock.value, events: () => [] },
      base: prepareHumanPlan(motion, over),
      parts: [],
      overlay: true,
      ...(motion.decisive === undefined ? {} : { decisive: motion.decisive }),
      interrupts: {
        stand: [
          {
            window: { start: "recover", end: 1 },
            kind: "inertialize",
            entry: 0,
            blend: AutoMovieMotionHumanCut.blend("deliberate"),
          },
        ],
        putDown: [
          {
            window: { start: "recover", end: 1 },
            kind: "inertialize",
            entry: 0,
            blend: AutoMovieMotionHumanCut.blend("deliberate"),
          },
        ],
      },
    });
  warnings.push(...(prepared.warnings ?? []));
  const notes: Pick<typeof prepared, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!resolved.success)
    return {
      success: false,
      value: prepared.value,
      errors: [...resolved.errors, ...(prepared.success ? [] : prepared.errors)],
      ...notes,
    };
  if (!prepared.success) return { ...prepared, ...notes };
  return {
    ...prepared,
    value: planned.success ? { ...prepared.value, offers: planned.value.offers } : prepared.value,
    ...notes,
  };
}
