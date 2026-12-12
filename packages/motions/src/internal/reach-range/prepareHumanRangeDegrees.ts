import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanRange,
} from "@automovie/interface";

import { humanRangeShareOf } from "../seeded-variation/humanRangeShareOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { humanRangeAdmitAmount } from "./humanRangeAdmitAmount";
import { prepareHumanRangeChecked } from "./prepareHumanRangeChecked";
import { prepareHumanRangeLimit } from "./prepareHumanRangeLimit";

/**
 * The clinical degrees of a joint's motion by an amount.
 * Parameter bone: The joint.
 * Parameter motion: The motion.
 * Returns: The reader, from the amount, on any rung, of the signed degrees, as
 * the posture's clinical angles are.
 * When the joint has no range, the motion's axis is locked or
 * has no room, explicit degrees are negative or past the limit, or an
 * explicit source is empty.
 */
export function prepareHumanRangeDegrees(
  bone: AutoMovieHumanoidBone,
  motion: IAutoMovieMotionHumanRange.Motion,
): (input: IAutoMovieMotionHumanRange.Amount) => ReturnType<typeof humanRangeShareOf> {
  const end: number | null = prepareHumanRangeLimit(bone)(motion);
  if (end === null) return (): ReturnType<typeof humanRangeShareOf> => refuseHumanMotion({
    kind: "parameter", axis: "motion", value: motion,
    reason: `${bone} has no range in ${motion}`,
    fix: "choose a motion the named joint supports",
  });
  const check: ReturnType<typeof prepareHumanRangeChecked> =
    prepareHumanRangeChecked(Math.abs(end), `${bone} ${motion}`);
  const sign: number = Math.sign(end);
  return (input: IAutoMovieMotionHumanRange.Amount): ReturnType<typeof humanRangeShareOf> => {
    const amount: IAutoMovieMotionHumanRange.IAmountSource = humanRangeAdmitAmount(
      input,
    );
    const measured: ReturnType<typeof humanRangeShareOf> = amount.type === "explicit"
      ? check(amount)
      : humanRangeShareOf(amount);
    return measured.success
      ? { ...measured, value: measured.value * (amount.type === "explicit" ? sign : end) }
      : measured;
  };
}
