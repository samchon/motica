import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanHandFrame } from "../../../authoring/AutoMovieMotionHumanHandFrame";
import { HUMAN_TIMING_PAUSES } from "../../authored-motion-timing/HUMAN_TIMING_PAUSES";
import { humanTimingTransport } from "../../partner-contact/humanTimingTransport";
import type { IHumanOverHeadMeasure } from "./IHumanOverHeadMeasure";
import type { RigidOverHeadInput } from "./RigidOverHeadInput";
import {
  prepareHumanHelmetRemovalRoute as prepareRoute,
} from "./prepareHumanHelmetRemovalRoute";

/** Time the slower hand's approach and the rigid lift from the displayed seat. */
export function measureHumanReachRemoveHelmet(
  context: IAutoMovieMotionHumanActionContext,
  props: RigidOverHeadInput,
): IAutoMovieResult<IHumanOverHeadMeasure, IAutoMovieMotionError, null> {
  const prepared = prepareRoute(context, props);
  if (!prepared.success) return prepared;
  const { seated, raised, brace, hold } = prepared.value;
  const place: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
    AutoMovieEngineRigidTransform.preparePoint(seated);
  const left: IAutoMovieVector3 = AutoMovieMotionHumanHandFrame.prepareOfPose(
    context.body, "left", "grip",
  )(context.entry.pose).point;
  const right: IAutoMovieVector3 = AutoMovieMotionHumanHandFrame.prepareOfPose(
    context.body, "right", "grip",
  )(context.entry.pose).point;
  const placed: number = humanTimingTransport(
    Math.max(
      AutoMovieEngineVector3.distance(left, place(brace.frame.translation)),
      AutoMovieEngineVector3.distance(right, place(hold.frame.translation)),
    ),
  );
  const lifted: number = placed + humanTimingTransport(
    AutoMovieEngineVector3.distance(seated.position, raised.position),
  );
  return { ...prepared, value: { placed, lifted, release: lifted + HUMAN_TIMING_PAUSES.brief } };
}
