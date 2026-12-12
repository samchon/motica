import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanTrace } from "../../authoring/AutoMovieMotionHumanTrace";
import { humanStrokeMeetingFrame } from "./humanStrokeMeetingFrame";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the starting frame of the repeated stroke. */
export function readHumanRepeatStart(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanRepeat.IStart,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  const stroke: IAutoMovieMotionHumanRepeat.IStroke = props.stroke;
  switch (stroke.type) {
    case "between":
      return { success: true, value: stroke.from.target };
    case "slide":
    case "pivot":
      return { success: true, value: stroke.goal };
    case "trace":
      return AutoMovieMotionHumanTrace.start(context, {
        path: stroke.path,
        frame: stroke.frame,
      });
    case "meeting": {
      const meeting: ReturnType<typeof humanStrokeMeetingFrame> = humanStrokeMeetingFrame(context, stroke);
      return meeting.success ? { ...meeting, value: { type: "world", transform: meeting.value } } : meeting;
    }
    case "twist":
    case "aim":
    case "joint":
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: "stroke",
        value: stroke.type,
        reason: `a ${stroke.type} stroke starts wherever the hand or the joint already is`,
        fix: "approach the goal the hand holds the tool at instead",
      }, context.offset);
  }
}
