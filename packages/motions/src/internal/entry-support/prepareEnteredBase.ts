import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
} from "@automovie/interface";

import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { findHumanContactLimb } from "../action-preparation/findHumanContactLimb";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareEnteredPose } from "./prepareEnteredPose";

/**
 * Hold the entry and remove joint or contact ownership for released limbs. A
 * hand that holds a prop is always left to its custody, which carries the
 * held arm while no part of the act drives it: holding it here would drive
 * the hand, and custody refuses any act that drives a holding hand.
 */
export function prepareEnteredBase(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IEntered,
): IAutoMovieMotionHumanPreparedPart {
  if (context.carrier !== undefined) return prepareHumanPart({});
  const holds: IAutoMovieMotionHumanEntryState["holds"] = context.entry.holds;
  const left: boolean = holds.left !== undefined;
  const right: boolean = holds.right !== undefined;
  if (!left && !right && props.releaseArm === undefined)
    return prepareEnteredPose(context, props.phases.end);
  const released: "leftArm" | "rightArm" | undefined =
    props.releaseArm === undefined ? undefined : `${props.releaseArm}Arm`;
  const pose: IAutoMoviePose = context.entry.pose;
  const supports: readonly IAutoMovieMotionHumanEntryState.ISupport[] =
    context.entry.supports;
  const entry: IAutoMovieMotionHumanEntryState = {
    ...context.entry,
    pose: left || right
      ? {
          ...pose,
          joints: pose.joints.filter(({ bone }: IAutoMovieJointPose): boolean => {
            const channel: AutoMovieMotionHumanChannel = motionHumanChannel(bone);
            return (
              !(left && (channel === "leftArm" || channel === "leftHand")) &&
              !(right && (channel === "rightArm" || channel === "rightHand"))
            );
          }),
        }
      : pose,
    supports: supports.filter(
      ({ kind, part }: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        !(left && part === "leftHand") &&
        !(right && part === "rightHand") &&
        (released === undefined || kind === "grip" || kind === "strike" ||
          findHumanContactLimb(part) !== released),
    ),
  };
  return prepareEnteredPose({ ...context, entry }, props.phases.end);
}
