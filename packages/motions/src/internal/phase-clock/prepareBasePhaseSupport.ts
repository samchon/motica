import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResult,
} from "@automovie/interface";

import { contact as humanSupportFrameContact } from "../carrier-support/human-support-frame/contact";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IBaseFootSupports } from "./IBaseFootSupports";
import { admitBaseFootSupport } from "./admitBaseFootSupport";

/** Admit the stationary foot plants that survive a phase remap. */
export function prepareBasePhaseSupport(
  context: IAutoMovieMotionHumanActionContext,
  end: number,
): IAutoMovieResult<IBaseFootSupports, IAutoMovieMotionError, null> {
  const { feet }: IAutoMovieMotionHumanActionContext["entry"] = context.entry;
  if (!feet.left.planted || !feet.right.planted)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "base",
      value: "unplanted foot",
      reason: "the transition starts on two foot plants",
      fix: "plant both feet before the transition",
    }]);
  const left: IAutoMovieMotionHumanContactWindow.ISupport = humanSupportFrameContact(context, "leftFoot");
  const right: IAutoMovieMotionHumanContactWindow.ISupport = humanSupportFrameContact(context, "rightFoot");
  const first: ReturnType<typeof admitBaseFootSupport> = admitBaseFootSupport(context, end, left);
  if (!first.success) return first;
  if (left.kind !== right.kind || (left.kind !== "ground" && right.kind !== "ground" && left.subject !== right.subject)) {
    const second: ReturnType<typeof admitBaseFootSupport> = admitBaseFootSupport(context, end, right);
    if (!second.success) return second;
  }
  return { success: true, value: { left, right } };
}
