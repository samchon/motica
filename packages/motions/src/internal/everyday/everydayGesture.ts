import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGesture,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanGesture } from "../../authoring/AutoMovieMotionHumanGesture";
import { GESTURE_INTERRUPTS } from "../human-gesture/GESTURE_INTERRUPTS";

/**
 * Prepare a gesture on the entry support or over a carrier.
 */
export function everydayGesture(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGesture.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const prepared: ReturnType<typeof AutoMovieMotionHumanGesture.prepareStroke> =
    AutoMovieMotionHumanGesture.prepareStroke(context, context.params);
  if (!prepared.success) return prepared;
  const stroke: IAutoMovieMotionHumanGesture.IPreparedStroke = prepared.value;
  const bound: ReturnType<typeof stroke.bind> = stroke.bind(
    stroke.phases,
  );
  const warnings: IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(bound.warnings ?? [])];
  if (!bound.success) return warnings.length === 0 ? bound : { ...bound, warnings };
  const motion: IAutoMovieMotionHumanGesture.IBoundStroke = bound.value;
  const value: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // The prepared posture part supplies the gesture's event list.
    phases: { ...stroke.phases, events: () => [] },
    base: motion.part,
    parts: [],
    interrupts: GESTURE_INTERRUPTS,
    overlay: true,
    ...(motion.balanceWindow === undefined
      ? {}
      : { balanceWindow: motion.balanceWindow }),
  });
  warnings.push(...(value.warnings ?? []));
  return warnings.length === 0 ? value : { ...value, warnings };
}
