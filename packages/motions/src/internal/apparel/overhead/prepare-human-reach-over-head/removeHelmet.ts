import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareCustodyShareResult } from "../../../prepared-tracks/prepareCustodyShare";
import { ORIGIN } from "../../../reference-frames/ORIGIN";
import { prepareHumanReachHelmetCapture } from "../prepareHumanReachHelmetCapture";

/** Start the rigid course exactly where the two fitted hands take the shell. */
export function removeHelmet<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IOverHead<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const prepared = prepareHumanReachHelmetCapture(context, props);
  if (!prepared.success) return prepared;
  const route = prepared.value;
  const bearing: ReturnType<typeof prepareCustodyShareResult> = prepareCustodyShareResult(
    context,
    {
      phases: props.phases,
      prop: props.prop,
      frame: { type: "world", transform: ORIGIN },
      holders: [
        { side: "left", site: route.brace.id, start: props.times.placed },
        { side: "right", site: route.hold.id, start: props.times.placed },
      ],
      path: [
        { time: props.times.placed, pose: route.seated },
        { time: props.times.lifted, pose: route.raised },
      ],
    },
    route,
  );
  const warnings: readonly IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(bearing.warnings ?? [])];
  if (!bearing.success) return { ...bearing, warnings };
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...bearing.value,
    events: [
      { name: "capture", time: route.capture },
      { name: "lifted", time: route.lifted },
      { name: "carried", time: route.carried },
    ],
  };
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
