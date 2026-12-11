import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStep,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanFrameHeading } from "../reference-frames/humanFrameHeading";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { planHumanWalk } from "../walk-footprints/planHumanWalk";
import { prepareHumanWalk } from "../walk-step-schedule/prepareHumanWalk";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanWalkPlan } from "../walk-footprints/IHumanWalkPlan";

/**
 * Walks to a root frame in whole steps between two instants of the act and
 * stands on its arrival, facing the frame's heading.
 */
export function stepToward<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IToward<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const feet: IAutoMovieMotionHumanActionContext["entry"]["feet"] =
    context.entry.feet;
  if (!feet.left.planted && !feet.right.planted)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "target",
      value: "airborne",
      reason: "the entry has no planted foot to step from",
      fix: "enter the act standing (a stand, a landing) or travel from a base",
    }], 0, context.entry.posture.root);
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  const frame: ReturnType<ReturnType<typeof prepareHumanFrame>> = prepareHumanFrame(context, props.target)();
  const requested: ReturnType<typeof frame.at> = frame.at(start);
  if (!requested.success) return requested;
  const target: IAutoMovieRigidTransform = requested.value;
  const route: IAutoMovieMotionHumanStep.IMeasureLocomote = {
    mode: "walk",
    path: [target.position],
    face: humanFrameHeading(target.rotation),
  };
  const walked: ReturnType<typeof planHumanWalk> = planHumanWalk(context, route, start);
  if (!walked.success) return withContactWarnings(walked, requested);
  const plan: IHumanWalkPlan = walked.value;
  if (start + plan.end > end + 1e-9)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "parameter",
      axis: "end",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: start + plan.end,
        maximum: null,
        unit: "seconds",
      },
      reason: `the steps take ${plan.end.toFixed(3)} s, but ${props.start} to ${props.end} lasts ${(end - start).toFixed(3)} s`,
      fix: "lengthen the window to the steps' seconds or step to a nearer target",
    }], start, target.position), requested, walked);
  return withContactWarnings(prepareHumanWalk(context, plan, route, start, props.phases.end), requested, walked);
}
