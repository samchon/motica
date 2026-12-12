import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanHandFrame } from "../../../authoring/AutoMovieMotionHumanHandFrame";
import { HUMAN_TIMING_PAUSES } from "../../authored-motion-timing/HUMAN_TIMING_PAUSES";
import { humanTimingTransport } from "../../partner-contact/humanTimingTransport";
import {
  prepareHumanClosedCollarRemovalCourse as course,
} from "../hands/prepareHumanClosedCollarRemovalCourse";
import type { HumanThreadInput } from "./HumanThreadInput";
import type { IHumanThreadMeasure } from "./IHumanThreadMeasure";

/** Time the approach and axial lift of the collar from its displayed seat. */
export function measureHumanReachRemoveClosedCollar(
  context: IAutoMovieMotionHumanActionContext,
  props: HumanThreadInput,
): IAutoMovieResult<IHumanThreadMeasure, IAutoMovieMotionError, null> {
  const fitted = course(context, props);
  if (!fitted.success) return fitted;
  const route = fitted.value;
  const entered: IAutoMovieVector3 = AutoMovieMotionHumanHandFrame.prepareOfPose(
    context.body, props.held!.hand, "grip",
  )(context.entry.pose).point;
  const opening: number = humanTimingTransport(
    AutoMovieEngineVector3.distance(entered, route.handle),
  );
  const clear: number = opening + humanTimingTransport(
    AutoMovieEngineVector3.distance(route.seated.position, route.raised.position),
  );
  return { ...fitted, value: { opening, clear, end: clear + HUMAN_TIMING_PAUSES.brief } };
}
