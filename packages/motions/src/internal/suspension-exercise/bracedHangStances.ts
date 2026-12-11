import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHangBracedHold } from "../locomotion/IHangBracedHold";
import type { IHangBracedStance } from "../locomotion/IHangBracedStance";
import type { IHangStaged } from "./IHangStaged";
import { bracedHangHold } from "./bracedHangHold";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * A braced hang's stances for the closed-form solver: each limb's hold read
 * once at the action's start (a braced frame is fixed), or null when a stance
 * does not hold both hands and both feet.
 */
export function bracedHangStances(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IHang<string>,
  staged: readonly IHangStaged[],
): IAutoMovieResult<IHangBracedStance[] | null, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const out: IHangBracedStance[] = [];
  for (const stance of props.stances) {
    let leftHand: IHangBracedHold | undefined;
    let rightHand: IHangBracedHold | undefined;
    let leftFoot: IHangBracedHold | undefined;
    let rightFoot: IHangBracedHold | undefined;
    for (const hold of stance.holds) {
      const { effector } = hold;
      if (effector.type !== "hand" && effector.type !== "foot")
        return withContactWarnings({ success: true, value: null }, { warnings });
      const reading: ReturnType<typeof bracedHangHold> = bracedHangHold(context, hold, staged);
      if (!reading.success) return withContactWarnings(reading, { warnings });
      warnings.push(...(reading.warnings ?? []));
      const held: IHangBracedHold = reading.value;
      if (effector.type === "hand")
        if (effector.side === "left") leftHand = held;
        else rightHand = held;
      else if (effector.side === "left") leftFoot = held;
      else rightFoot = held;
    }
    if (
      leftHand === undefined ||
      rightHand === undefined ||
      leftFoot === undefined ||
      rightFoot === undefined
    )
      return withContactWarnings({ success: true, value: null }, { warnings });
    out.push({
      time: props.phases.time(stance.time),
      holds: { leftHand, rightHand, leftFoot, rightFoot },
    });
  }
  return withContactWarnings({ success: true, value: out }, { warnings });
}
