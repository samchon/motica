import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHelmetCapture } from "./prepare-human-reach-helmet-capture/IHelmetCapture";
import {
  prepareHumanHelmetRemovalRoute as prepareRoute,
} from "./prepareHumanHelmetRemovalRoute";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the two-hand capture and admit the shell's full axial lift. */
export function prepareHumanReachHelmetCapture<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IOverHead<Instant>,
): IAutoMovieResult<IHelmetCapture, IAutoMovieMotionError, null> {
  const capture: number = props.phases.time(props.times.placed);
  const lifted: number = props.phases.time(props.times.lifted);
  const carried: number = props.phases.time(props.times.release);
  if (capture <= 0 || lifted <= capture || carried < lifted || carried > props.phases.end)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "times",
      value: [capture, lifted, carried],
      reason: "helmet removal needs an approach, capture, and lift before the carry cue",
      fix: "order placed, lifted and release inside the action, with time for the approach and lift",
    });
  const prepared = prepareRoute(context, props, capture);
  return prepared.success ? { ...prepared, value: { ...prepared.value, capture, lifted, carried } } : prepared;
}
