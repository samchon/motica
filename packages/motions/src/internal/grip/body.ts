import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieResult,
} from "@automovie/interface";

import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { prepareHumanGripBodyGoal } from "../reach-placement/prepareHumanGripBodyGoal";
import type { IGrasp } from "./IGrasp";

/**
 * A grasp of a body site (a partner's palm, one's own wrist): the palm laid on
 * the site against its outward normal, held fixed unless the author frees it,
 * the preshape the flat hand.
 */
export function body<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  time: number,
): IAutoMovieResult<IGrasp, IAutoMovieMotionError, null> {
  const target: ReturnType<typeof prepareHumanGripBodyGoal> = prepareHumanGripBodyGoal(context, props, time);
  if (!target.success) return target;
  const value: IGrasp = {
    side: props.side,
    kind: props.grip ?? "power",
    goal: target.value,
    hand: undefined,
    socket: undefined,
    prop: undefined,
    open: HumanHandShape(props.side, "flat"),
    fingers: undefined,
  };
  return { ...target, value };
}
