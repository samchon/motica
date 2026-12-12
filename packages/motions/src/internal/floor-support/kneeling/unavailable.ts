import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

export function unavailable(
  context: IAutoMovieMotionHumanActionContext, reason: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "rise",
    value: true,
    reason,
    fix: "enter a stationary reverse-lunge half kneel with free hands and the requested knee bearing",
  }, context.offset, context.entry.posture.root);
}
