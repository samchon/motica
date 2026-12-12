import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import { prepareHumanPlacedJoint } from "./prepareHumanPlacedJoint";

/**
 * Prepare a reader of a shoulder's frame on a form's plan at a second: the
 * shoulder joint where the plan stands it then, turned by the root's yaw (+X
 * left, +Y up, +Z ahead), so a hand's place rides the stance as it sinks,
 * shifts and turns.
 *
 * @param body The body.
 * @param plan The form's plan beneath the arms.
 * @returns The reader of a side and a second: the frame and the posture.
 */
export function prepareMartialArtShoulderFrame(
  body: IAutoMovieMotionHumanBody,
  plan: IAutoMovieMotionHumanActionPlan,
): (
  side: AutoMovieHumanSide,
  t: number,
) => { frame: IHumanFramePrepared; posture: IAutoMovieMotionHumanPosture } {
  const shoulders: Record<
    AutoMovieHumanSide,
    ReturnType<typeof prepareHumanPlacedJoint>
  > = {
    left: prepareHumanPlacedJoint(body, "leftUpperArm"),
    right: prepareHumanPlacedJoint(body, "rightUpperArm"),
  };
  return (side: AutoMovieHumanSide, t: number) => {
    const posture: IAutoMovieMotionHumanPosture = plan.posture(t);
    return {
      frame: prepareHumanFrame({
        origin: shoulders[side](posture),
        yaw: posture.yaw,
      }),
      posture,
    };
  };
}
