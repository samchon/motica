import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStand,
  IAutoMovieMotionHumanStandUpright,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareStandClearArms } from "../body-kinematics/prepareStandClearArms";
import { contact as humanSupportFrameContact } from "../carrier-support/human-support-frame/contact";
import { STAND_SWAY } from "../locomotion/STAND_SWAY";
import { prepareStandRoot } from "../locomotion/prepareStandRoot";
import { sway as humanSkillSway } from "../striking-timing/human-skill/sway";
import type { IHumanStandFeet } from "./IHumanStandFeet";
import type { IHumanStandSettle } from "./IHumanStandSettle";
import { prepareStandFeet } from "./prepareStandFeet";
import { prepareStandFeetOffset } from "./prepareStandFeetOffset";
import { prepareWriteStandFeet } from "./prepareWriteStandFeet";

/**
 * A quiet stance's geometry from its entry, fitted once as data: where each
 * foot stands, the root over them, and the arms hanging relaxed beside the
 * thighs of that settled stance, which may stand wider or staggered than the
 * quiet stance.
 * @param context The occurrence, its entry and the stance's support and sway.
 */
export function settleStand(
  context: IAutoMovieMotionHumanActionContext<
    Pick<IAutoMovieMotionHumanStand.IParams, "on" | "sway">
  >,
): IAutoMovieResult<IHumanStandSettle, IAutoMovieMotionError, null> {
  const yaw: number = context.entry.posture.yaw;
  const feet: IHumanStandFeet = prepareStandFeet(context.body)(
    context.entry,
    yaw,
  );
  const upright: IAutoMovieMotionHumanStandUpright.IAlignment =
    context.body.upright;
  const middle: IAutoMovieVector3 = prepareStandRoot(context.body)(
    feet.flat,
    yaw,
  );
  const sway: number =
    context.params.sway ?? STAND_SWAY * humanSkillSway(context.skill);
  const left: IAutoMovieMotionHumanContactWindow.ISupport =
    humanSupportFrameContact(context, "leftFoot");
  const right: IAutoMovieMotionHumanContactWindow.ISupport =
    humanSupportFrameContact(context, "rightFoot");
  const arms: ReturnType<ReturnType<typeof prepareStandClearArms>> = prepareStandClearArms(context.body)([
    prepareWriteStandFeet(context.body)(feet)(
      { root: middle, yaw, pitch: 0, roll: 0, joints: upright.joints, limbs: {} } satisfies IAutoMovieMotionHumanPosture,
      1,
    ),
  ]);
  if (!arms.success) return arms;
  const value: IHumanStandSettle = {
    feet,
    from: context.entry.posture.root,
    middle,
    initial: prepareStandFeetOffset(context.body)(feet)(0),
    joints: {
      ...arms.value,
      ...upright.joints,
    },
    sway,
    supports: { left, right },
    on:
      context.params.on ??
      (context.entry.feet.left.planted &&
      context.entry.feet.right.planted &&
      left.kind === "prop" &&
      right.kind === "prop" &&
      left.subject === right.subject
        ? { prop: left.subject }
        : undefined),
  };
  return { ...arms, value };
}
