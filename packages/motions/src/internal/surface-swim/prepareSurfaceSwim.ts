import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanSwim,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { SURFACE_SWIM_CUTS } from "./SURFACE_SWIM_CUTS";
import { prepareSurfaceStroke } from "./prepareSurfaceStroke";

/**
 * Prepare the stroke on its own clock and keep the final relaxed pose.
 *
 * A dog paddle changes position. A falter reaches a breath so a recovery
 * stroke can take over at relax. The stroke ends immersed, as `Base.swim`
 * does, so the swimmer treads water or swims on without entering again.
 */
export function prepareSurfaceSwim(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwim.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const prepared: ReturnType<typeof prepareSurfaceStroke> = prepareSurfaceStroke(context);
  const stroke: IHumanPlan | null = prepared.value;
  if (stroke === null) return noHumanMotionValue(prepared);
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "surface" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "surface", length: stroke.end, fixed: true, event: false },
      ],
    });
  if (!clock.success) {
    const warnings: IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(clock.warnings ?? [])];
    return {
      ...clock,
      errors: prepared.success ? clock.errors : [...prepared.errors, ...clock.errors],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { ...clock.value, events: (): never[] => [] },
      base: { ...prepared, value: prepareHumanPlan({ ...stroke, base: { kind: "immersed" } }) },
      parts: [],
      family: "swim",
      interrupts: SURFACE_SWIM_CUTS,
    });
  return clock.warnings === undefined ? result : {
    ...result,
    warnings: [...clock.warnings, ...(result.warnings ?? [])],
  };
}
