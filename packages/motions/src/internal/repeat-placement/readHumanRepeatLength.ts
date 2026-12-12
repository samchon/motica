import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { admitHumanRepeatCount } from "./admitHumanRepeatCount";
import { excursion } from "./excursion";
import { humanStrokeTraceCycle } from "./humanStrokeTraceCycle";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the duration of the repeated stroke in seconds. */
export function readHumanRepeatLength(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanRepeat.ILength,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const { stroke }: IAutoMovieMotionHumanRepeat.ILength = props;
  const count: ReturnType<typeof admitHumanRepeatCount> = admitHumanRepeatCount(props.count, context);
  if (!count.success) return count;
  if (props.cycleSeconds !== undefined) return { success: true, value: props.count * props.cycleSeconds };
  const speed: number =
    props.speed ??
    (AutoMovieMotionHumanDefaults.value(context, { key: "repeat.speed" })
      .value as number);
  if (speed <= 0)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "speed",
      value: speed,
      reason: "a stroke paced at no speed never ends",
      fix: "give a positive pace in metres per second",
    }, context.offset);
  // A trace runs its closed path once per cycle, not out and back.
  if (stroke.type === "trace") {
    const cycle: ReturnType<typeof humanStrokeTraceCycle> = humanStrokeTraceCycle(context, stroke, speed);
    return cycle.success ? { ...cycle, value: props.count * cycle.value } : cycle;
  }
  const distance: ReturnType<typeof excursion> = excursion(context, stroke, props.effector);
  return distance.success ? { ...distance, value: (props.count * 2 * distance.value) / speed } : distance;
}
