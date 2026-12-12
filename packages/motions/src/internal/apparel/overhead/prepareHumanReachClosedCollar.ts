import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanCustody } from "../../../authoring/AutoMovieMotionHumanCustody";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../../part-composition/joinHumanParts";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { prepareHumanClosedCollarCourse as course } from "../hands/prepareHumanClosedCollarCourse";
import type { IHumanThreadMeasure } from "./IHumanThreadMeasure";

/** Lower a closed rigid collar over a stationary head and wear it at release. */
export function prepareHumanReachClosedCollar<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IThread<Instant>,
  times: IHumanThreadMeasure,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { phases, garment, held }: typeof props = props;
  const prepared = course(context, props, "prepare");
  if (!prepared.success) return prepared;
  const route = prepared.value;
  const bearing: ReturnType<typeof AutoMovieMotionHumanCustody.share> =
    AutoMovieMotionHumanCustody.share(context, {
      phases,
      prop: garment,
      frame: { type: "world", transform: ORIGIN },
      holders: [{ side: held!.hand, site: held!.site, end: "end" as Instant }],
      path: [
        { time: "start" as Instant, pose: route.entry },
        { time: props.times.opening, pose: route.opening },
        { time: props.times.clear, pose: route.clear },
      ],
    });
  const warnings: readonly IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(bearing.warnings ?? [])];
  if (!bearing.success) return { ...bearing, warnings };
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    bearing.value,
    prepareHumanPart({
      events: [
        { name: "collarOpening", time: times.opening },
        { name: "collarClear", time: times.clear },
        { name: "collarWorn", time: times.end },
      ],
      wears: [{ prop: garment, bone: "neck", start: 1 }],
    }),
  ]);
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
