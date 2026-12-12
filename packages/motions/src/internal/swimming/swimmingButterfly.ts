import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import type { AutoMovieMotionHumanSwimming } from "../../sport/AutoMovieMotionHumanSwimming";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitSurfaceSwimEntry } from "../surface-swim/admitSurfaceSwimEntry";
import { SURFACE_SWIM_CUTS } from "../surface-swim/SURFACE_SWIM_CUTS";

/**
 * Perform whole bilateral butterfly cycles in place on a level water plane.
 */
export function swimmingButterfly(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSwimming.IButterfly>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const entered: ReturnType<typeof admitSurfaceSwimEntry> = admitSurfaceSwimEntry(context);
  if (!entered.success) return entered;
  const request: IAutoMovieMotionHumanBase.IMeasureSwim = {
    ...context.params,
    stroke: "butterfly",
  };
  const measured: ReturnType<typeof AutoMovieMotionHumanBase.measureSwim> = AutoMovieMotionHumanBase.measureSwim(context, request);
  if (!measured.success) return withContactWarnings(measured, entered);
  const { duration }: typeof measured.value = measured.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"stroke">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "stroke", length: duration, fixed: true, event: false }],
    });
  if (!clock.success) return withContactWarnings(clock, entered, measured);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: clock.value,
    base: AutoMovieMotionHumanBase.swim(context, {
      ...request,
      phases: clock.value,
      start: "start",
      end: "end",
    }),
    parts: [],
    family: "swim",
    interrupts: SURFACE_SWIM_CUTS,
  }), entered, measured, clock);
}
