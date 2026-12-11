import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanReach,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import type { IHumanReachSample } from "../IHumanReachSample";
import { prepareHumanReachPole } from "../prepareHumanReachPole";
import type { IHumanReachTrajectoryGoal } from "../IHumanReachTrajectoryGoal";

/**
 * The elbow's hint at a second: the named preset's place, the pole's origin,
 * or the hanging arm's place for an elbow placed by a rule.
 */
export function prepareHint(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanReachTrajectoryGoal,
): IHumanReachSample<IAutoMovieVector3> {
  const bend: IAutoMovieMotionHumanReach.IElbow | undefined = props.bend;
  if (bend?.type === "preset")
    return AutoMovieMotionHumanBend.prepareArm(
      context.body,
      props.side,
      bend.preset,
    );
  if (bend?.type === "pole") return prepareHumanReachPole(context, bend.target);
  return AutoMovieMotionHumanBend.prepareHang(context.body, props.side);
}
