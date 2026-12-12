import type {
  IAutoMovieBodyMeasure,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { HUMAN_GAPS } from "./HUMAN_GAPS";
import type { HumanGapMeasure as GapMeasure } from "./HumanGapMeasure";
import type { HumanGapRequest as GapRequest } from "./HumanGapRequest";
import { humanGapHandingReach as handingReach } from "./humanGapHandingReach";

/**
 * The gap of a request between two people.
 * Parameter request: A named gap or metres.
 * Parameter self: The approaching person.
 * Parameter other: The other person; the approaching person when absent (a prop
 * or point target).
 * @param context The actor and opening second when preparing an approach.
 * @returns Positive metres or the finding on the requested gap.
 */
export function humanGap(
  request: GapRequest,
  self: Pick<IAutoMovieBodyMeasure, GapMeasure>,
  other: Pick<IAutoMovieBodyMeasure, GapMeasure> = self,
  context?: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (typeof request === "number")
    return request > 0
      ? { success: true, value: request }
      : createHumanRangeRefusal("at", request, {
          kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
        }, refuse);
  if (request !== "handing") return { success: true, value: HUMAN_GAPS[request] };
  const height: number =
    (self.waistHeight +
      self.chestHeight +
      other.waistHeight +
      other.chestHeight) /
    4;
  const meeting: number = handingReach(self, height) + handingReach(other, height);
  if (meeting <= 0)
    return refuse({
      kind: "reach",
      axis: "at",
      value: request,
      reason: `the two hands cannot meet ahead of the chests at a ${height.toFixed(3)} m handover height: their reaches sum to ${meeting.toFixed(3)} m`,
      fix: "give the gap in metres, or hand over between people whose arms reach that height",
    });
  return { success: true, value: meeting };

  function refuse(props: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return context === undefined
      ? refuseHumanMotion(props)
      : humanValidationFailure(context, [props]);
  }
}
