import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanAquatic } from "../../sport/AutoMovieMotionHumanAquatic";
import { SURFACE_SWIM_CUTS } from "./SURFACE_SWIM_CUTS";
import { admitSurfaceSwimEntry } from "./admitSurfaceSwimEntry";
import { measureBaseSwim } from "./measureBaseSwim";
import { prepareBaseSwim } from "./prepareBaseSwim";

/** Prepare an immersed swimmer's stroke after checking that both hands are free. */
export function prepareSurfaceSwimInPlace(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanAquatic.ISurfaceInPlace>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const entered: ReturnType<typeof admitSurfaceSwimEntry> = admitSurfaceSwimEntry(context);
  if (!entered.success) return entered;
  const { kind, water, cycles }: AutoMovieMotionHumanAquatic.ISurfaceInPlace = context.params;
  const request: IAutoMovieMotionHumanBase.IMeasureSwim = {
    stroke: kind,
    water,
    ...(cycles === undefined ? {} : { cycles }),
  };
  const measured: IAutoMovieMotionHumanBase.ISwimMeasure = measureBaseSwim(context, request);
  if (!measured.success) return measured;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "surface" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "surface",
          length: measured.value.duration,
          fixed: true,
          event: false,
        },
      ],
    });
  const warnings: IAutoMovieMotionError[] = [...(measured.warnings ?? []), ...(clock.warnings ?? [])];
  if (!clock.success)
    return warnings.length === 0 ? clock : { ...clock, warnings };
  const phases: IAutoMovieMotionHumanPhases<"start" | "surface" | "end"> = clock.value;
  const stroke: ReturnType<typeof prepareBaseSwim<"start" | "surface" | "end">> = prepareBaseSwim(context, {
      ...request,
      cycles: measured.value.cycles,
      phases,
      start: "start",
      end: "end",
  });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: warnings.length === 0 ? stroke : {
      ...stroke, warnings: [...warnings, ...(stroke.warnings ?? [])],
    },
    parts: [],
    family: "swim",
    interrupts: SURFACE_SWIM_CUTS,
  });
}
