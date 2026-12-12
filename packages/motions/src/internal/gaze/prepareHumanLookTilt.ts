import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanHeadShare } from "../partner-contact/prepareHumanHeadShare";

/** Choose the seeded roll before preparing the joint track. */
export function prepareHumanLookTilt<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanLook.ITilt<Instant>,
): ReturnType<typeof AutoMovieMotionHumanPose.add> {
  const roll: number | IAutoMovieMotionHumanVariation.IQuantified =
    typeof props.roll === "number"
      ? props.roll
      : AutoMovieMotionHumanVariation.quantity(context, { range: props.roll });
  // The side bend is about each cervical joint's +Z, negative toward the
  // performer's left (`AutoMovieEngineHumanoidJointAxes`), so a roll to the
  // left is a negative abduction.
  const degrees: number = typeof roll === "number" ? roll : roll.value;
  const added: IAutoMovieMotionHumanJoints.Angles = prepareHumanHeadShare(1)(
    props.toward === "right" ? degrees : -degrees,
  );
  const part: ReturnType<typeof AutoMovieMotionHumanPose.add> = AutoMovieMotionHumanPose.add(
    context,
    { ...props, angles: { neck: added.neck!, head: added.head! } },
  );
  if (!part.success) return part;
  return {
    ...part,
    value: { ...part.value, variations: typeof roll === "number" ? [] : [roll.use] },
  };
}
