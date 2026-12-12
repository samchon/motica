import type {
  AutoMovieGripKind,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGrip,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_GRIP_CLOSING } from "../grasp/HUMAN_GRIP_CLOSING";
import { prepareHumanGripBones } from "../pickup/prepareHumanGripBones";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** The digits this grip may write. An omitted selection keeps the full grip. */
export function gripDigitBones(
  side: AutoMovieHumanSide,
  kind: AutoMovieGripKind,
  digits: readonly IAutoMovieMotionHumanGrip.Digit[] | undefined,
  filmTime?: number,
): IAutoMovieResult<readonly AutoMovieHumanoidBone[] | undefined, IAutoMovieMotionError, null> {
  if (digits === undefined) return { success: true, value: undefined };
  const allowed: readonly IAutoMovieMotionHumanGrip.Digit[] = HUMAN_GRIP_CLOSING[kind];
  if (
    digits.length === 0 ||
    digits.some((digit, i): boolean => !allowed.includes(digit) || digits.indexOf(digit) !== i)
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "digits.close",
      value: digits.join(", "),
      feasible: { kind: "alternatives", values: allowed },
      reason: `a ${kind} grip needs at least one distinct participating digit`,
      fix: "name distinct digits of this grip kind",
    }, filmTime);
  return { success: true, value: digits.flatMap(prepareHumanGripBones(side)) };
}
