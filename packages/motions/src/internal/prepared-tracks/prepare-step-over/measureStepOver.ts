import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import type { IClock as IStepOverPathClock } from "../../foot-support/step-over-path/IClock";
import { measure as stepOverPathMeasure } from "../../foot-support/step-over-path/measure";
import { measureStart } from "../../foot-support/step-over-path/measureStart";
import { readObstacle as prepareStepOverReadObstacle } from "./readObstacle";

/** Time the two swings and report the entered body's near-edge range. */
export function measureStepOver(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IMeasureOver,
): IAutoMovieResult<IAutoMovieMotionHumanStep.IOverMeasure, IAutoMovieMotionError, null> {
  const obstacle = prepareStepOverReadObstacle(context, props.obstacle);
  if (!obstacle.success) return obstacle;
  const lead = AutoMovieMotionHumanDominance.foot(context, props.lead);
  const measured: ReturnType<typeof measureStart> = measureStart(context, obstacle.value, lead);
  if (!measured.success) return measured;
  const { leading, trailing }: IStepOverPathClock = stepOverPathMeasure(
    context.body.measure.hipHeight,
  );
  return {
    ...measured,
    value: {
      lead: leading.end - leading.start,
      trail: trailing.end - trailing.start,
      standOff: measured.value.standOff,
    },
  };
}
