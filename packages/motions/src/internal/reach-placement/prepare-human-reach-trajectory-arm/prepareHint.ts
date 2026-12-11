import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";
import type { IHumanReachTrajectoryGoal } from "../IHumanReachTrajectoryGoal";

/**
 * The elbow's hint at a second: the named preset's place, the pole's origin,
 * or the hanging arm's place for an elbow placed by a rule.
 */
export function prepareHint(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanReachTrajectoryGoal,
): (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieVector3 {
  const bend: IAutoMovieMotionHumanReach.IElbow | undefined = props.bend;
  if (bend?.type === "preset")
    return AutoMovieMotionHumanBend.prepareArm(
      context.body,
      props.side,
      bend.preset,
    );
  if (bend?.type === "pole") {
    const pole: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame(
      context,
      bend.target,
    );
    return (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
    ): IAutoMovieVector3 =>
      pole((): IAutoMovieMotionHumanPosture => posture).pose(t).position;
  }
  return AutoMovieMotionHumanBend.prepareHang(context.body, props.side);
}
