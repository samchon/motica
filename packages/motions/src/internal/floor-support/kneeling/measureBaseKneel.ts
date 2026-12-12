import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import {
  WALK_ROOT_REFERENCE_HIP,
} from "../../locomotion/WALK_ROOT_REFERENCE_HIP";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { KNEEL_PHASE_SECONDS } from "./KNEEL_PHASE_SECONDS";

/** Measure the descent in seconds and the knee landings as shares of it. */
export function measureBaseKneel(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureKneel,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IKneelMeasure, IAutoMovieMotionError, null> {
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, props.manner);
  if (!manner.success) return manner;
  const first: number = KNEEL_PHASE_SECONDS.step + KNEEL_PHASE_SECONDS.lower;
  const duration: number = first + (props.knees === "both" ? KNEEL_PHASE_SECONDS.second : 0);
  const scale: number =
    Math.sqrt(context.body.measure.hipHeight / WALK_ROOT_REFERENCE_HIP) *
    manner.value.tempo;
  return { ...manner, value: { descent: duration * scale, contact: first / duration, second: 1 } };
}
