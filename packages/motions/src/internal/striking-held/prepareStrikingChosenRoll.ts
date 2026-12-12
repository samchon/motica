import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionHumanStrikingRoll,
} from "@automovie/interface";

import { humanFreedomChoiceChosen } from "../contact-freedom/humanFreedomChoiceChosen";
import type { IStrikingWristReach } from "./prepare-striking-wrist-reach/IStrikingWristReach";
import { prepareStrikingReachMiss } from "./prepareStrikingReachMiss";
import { prepareStrikingWristReach } from "./prepareStrikingWristReach";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

/**
 * Choose within the authored freedoms by physical fit. A named pose refusal
 * excludes its candidate, and so does a frame that stands the wrist beyond the
 * straight arm, which `prepareReachableStrikingRoll` would refuse.
 */
export function prepareStrikingChosenRoll(
  context: Pick<IAutoMovieMotionHumanActionContext, "body">,
  tool: IAutoMovieMotionHumanStrikingHeld.ITool,
  back: number,
): (
  props: Omit<IAutoMovieMotionHumanStrikingRoll.IChoice, "back">,
) => IAutoMovieMotionHumanStrikingHeld.IHandFrame {
  const wrist: ReturnType<typeof prepareStrikingWristReach> =
    prepareStrikingWristReach(context, tool);
  const miss: ReturnType<typeof prepareStrikingReachMiss> = prepareStrikingReachMiss(
    context,
    tool,
    back,
  );
  return (
    props: Omit<IAutoMovieMotionHumanStrikingRoll.IChoice, "back">,
  ): IAutoMovieMotionHumanStrikingHeld.IHandFrame => {
    const { frame, tried, freedoms, posture } = props;
    return frame(
      humanFreedomChoiceChosen({
        tried,
        freedoms,
        judge: (values: readonly number[]): number[] => {
          const posed: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
            frame(values);
          try {
            const current: IAutoMovieMotionHumanPosture =
              typeof posture === "function" ? posture(posed) : posture;
            const reach: IStrikingWristReach = wrist(posed, current);
            if (reach.distance > reach.limit) return [Infinity];
            return [miss(posed, current)];
          } catch (error) {
            if (isHumanMotionAbort(error)) return [Infinity];
            throw error;
          }
        },
      }).values,
    );
  };
}
