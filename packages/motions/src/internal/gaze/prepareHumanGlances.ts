import type { IAutoMovieMotionHumanLook } from "@automovie/interface";

import { planGlances } from "./planGlances";

/** Check each turn's start when planning its gaze layers. */
export function prepareHumanGlances(
  props: IAutoMovieMotionHumanLook.IGlances,
): ReturnType<typeof planGlances> {
  return planGlances(props, "independent");
}
