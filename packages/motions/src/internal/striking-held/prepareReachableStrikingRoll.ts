import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStrikingHeld,
} from "@automovie/interface";

import { STRIKING_ROLL_LIMITS } from "./STRIKING_ROLL_LIMITS";
import type { IStrikingWristReach } from "./prepare-striking-wrist-reach/IStrikingWristReach";
import { prepareStrikingReachMiss } from "./prepareStrikingReachMiss";
import { prepareStrikingWristReach } from "./prepareStrikingWristReach";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Admit a decisive tool frame only within straight-arm reach and the fitted 10
 * mm point bound.
 */
export function prepareReachableStrikingRoll(
  context: Pick<IAutoMovieMotionHumanActionContext, "body">,
  tool: IAutoMovieMotionHumanStrikingHeld.ITool,
  back: number,
  fix: string,
): (
  frame: IAutoMovieMotionHumanStrikingHeld.IHandFrame,
  posture: IAutoMovieMotionHumanPosture,
  filmTime?: number,
) => IAutoMovieResult<IAutoMovieMotionHumanStrikingHeld.IHandFrame, IAutoMovieMotionError, null> {
  const wrist: ReturnType<typeof prepareStrikingWristReach> =
    prepareStrikingWristReach(context, tool);
  const miss: ReturnType<typeof prepareStrikingReachMiss> = prepareStrikingReachMiss(
    context,
    tool,
    back,
  );
  return (
    frame: IAutoMovieMotionHumanStrikingHeld.IHandFrame,
    posture: IAutoMovieMotionHumanPosture,
    filmTime?: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanStrikingHeld.IHandFrame, IAutoMovieMotionError, null> => {
    const { distance, limit }: IStrikingWristReach = wrist(frame, posture);
    if (distance > limit)
      return refuseHumanMotion({
        kind: "reach",
        axis: "target",
        value: distance,
        feasible: { kind: "range", minimum: 0, maximum: limit, unit: "m" },
        reason: `the ${tool.side} wrist would be ${distance.toFixed(3)} m from its shoulder, beyond the arm's ${limit.toFixed(3)} m`,
        fix,
      }, filmTime, frame.point);
    const missed: number = miss(frame, posture);
    if (missed > STRIKING_ROLL_LIMITS.MISS)
      return refuseHumanMotion({
        kind: "reach",
        axis: "grasp",
        value: missed,
        feasible: { kind: "range", minimum: 0, maximum: STRIKING_ROLL_LIMITS.MISS, unit: "m" },
        reason: `as the ${tool.side} hand holds ${tool.prop ?? "nothing"}, the arm cannot turn it to this pose: fitted, it leaves the tool ${(missed * 1000).toFixed(0)} mm from where the pose asks it, with the wrist at ${((100 * distance) / limit).toFixed(0)} percent of the arm's length from the shoulder`,
        fix: "take the tool by a grasp made for this use (pickUp's `use`), stand so the stroke runs nearer the arm's own line, or choose another stroke",
      }, filmTime, frame.point);
    return { success: true, value: frame };
  };
}
