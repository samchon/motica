import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { humanReachEntityOf } from "../reach-placement/humanReachEntityOf";
import { prepareHumanReachObservation } from "../reach-placement/prepareHumanReachObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type { IObservedReachFit } from "./IObservedReachFit";
import type { IReachObservation } from "./IReachObservation";
import { prepareObservedReachFit } from "./prepareObservedReachFit";

/** Bind the prop for an observed Touch's first hold or back-and-forth stroke. */
export function prepareReachObservation(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanReach.IArm<string>, "phases" | "stages">,
): IAutoMovieResult<IReachObservation, IAutoMovieMotionError, null> | undefined {
  if (
    !("tracking" in context.params && context.params.tracking === "observed")
  )
    return undefined;
  const stage: IAutoMovieMotionHumanReach.IStage<string> | undefined =
    props.stages[0];
  const goal: IAutoMovieMotionHumanEffectorGoal | undefined =
    stage?.type === "goal"
      ? stage.goal
      : stage?.type === "stroke" && stage.stroke.type === "between"
        ? stage.stroke.from
        : undefined;
  if (goal?.track !== "live" || goal.delay !== 0) return undefined;
  const target: IAutoMovieMotionFrameTarget = goal.target;
  const entity: string | undefined = humanReachEntityOf(context, target);
  if (entity === undefined) return undefined;
  const nominal: IAutoMovieMotionHumanActionContext =
    prepareHumanReachObservation(context, entity);
  const observed: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =
    prepareHumanFrame(nominal, target)().atResult(0);
  if (!observed.success) return observed;
  const reference: IAutoMovieRigidTransform = observed.value;
  const fit: IObservedReachFit | undefined =
    context.settled === true
      ? prepareObservedReachFit(context, target, reference, props.phases)
      : undefined;
  const value: IReachObservation = {
    nominal,
    target,
    reference,
    ...(fit === undefined ? {} : { fit }),
  };
  return { ...observed, value };
}
