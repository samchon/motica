import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanArmTargetGoal } from "../../arm-targeting/prepareHumanArmTargetGoal";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { locateHumanFrameFailure } from "../../reference-frames/locateHumanFrameFailure";
import type { IHumanReachTrajectoryGoal } from "../IHumanReachTrajectoryGoal";
import { prepareFreeHumanReach } from "../prepareFreeHumanReach";
import { rested } from "./rested";

/**
 * An arm's limb goal from its hand target: the wrist placed for the surface,
 * the elbow by its rule (the least strain where the law names none; a level
 * upper arm or forearm placed by the bend law for the goal's wrist), and the
 * goal's freedom.
 */
export function prepareArmGoal(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanReachTrajectoryGoal,
): (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
  target: Omit<IAutoMovieMotionHumanArmTarget.ITarget, "curl">,
) => IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
  const goalOf: ReturnType<typeof prepareHumanArmTargetGoal> =
    prepareHumanArmTargetGoal(context.body, props.side);
  const own: ReturnType<typeof rested> = rested(
    context,
    props,
  );
  const free: ReturnType<typeof prepareFreeHumanReach> = prepareFreeHumanReach(context, props);
  const rule: IAutoMovieMotionHumanReach.IElbow["type"] | undefined =
    props.bend?.type;
  if (rule === "level" || rule === "forearmLevel") {
    const bend: ReturnType<typeof AutoMovieMotionHumanBend.prepareLevel> = (
      rule === "level"
        ? AutoMovieMotionHumanBend.prepareLevel
        : AutoMovieMotionHumanBend.prepareForearmLevel
    )({ body: context.body, side: props.side });
    return (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      target: Omit<IAutoMovieMotionHumanArmTarget.ITarget, "curl">,
    ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> => {
      const goal: IAutoMovieHumanLimbGoal = goalOf(target);
      const placed: ReturnType<typeof bend> = bend({
        posture,
        point: goal.point,
        ...(goal.rotation === undefined ? {} : { rotation: goal.rotation }),
      });
      if (!placed.success) return locateHumanFrameFailure(placed, context.subject, context.offset + t);
      const freedom: ReturnType<typeof free> = free(t, target.point, target.rotation);
      if (!freedom.success) return withContactWarnings(freedom, placed);
      return withContactWarnings({
        ...freedom,
        value: {
          ...goal,
          bend: placed.value,
          elbow: "placed",
          ...own,
          ...freedom.value,
        },
      }, placed);
    };
  }
  const elbow: Pick<IAutoMovieHumanLimbGoal, "elbow"> =
    rule === undefined || rule === "strain" ? { elbow: "strain" } : {};
  return (
    _posture: IAutoMovieMotionHumanPosture,
    t: number,
    target: Omit<IAutoMovieMotionHumanArmTarget.ITarget, "curl">,
  ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> => {
    const freedom: ReturnType<typeof free> = free(t, target.point, target.rotation);
    if (!freedom.success) return freedom;
    return {
      ...freedom,
      value: {
        ...goalOf(target),
        ...elbow,
        ...own,
        ...freedom.value,
      },
    };
  };
}
