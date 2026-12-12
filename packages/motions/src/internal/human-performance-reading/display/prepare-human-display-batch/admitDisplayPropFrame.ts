import type { Prop } from "../../Prop";
import { createHumanMotionAbort } from "../../../human-refusal-diagnostics/humanMotionAbort";

export function admitDisplayPropFrame(state: Prop): void {
  if (
    state.tethered.length !== 0 ||
    (state.prop.motion === undefined &&
      state.grips?.some((grip): boolean => grip.mount !== undefined) === true)
  )
    throw createHumanMotionAbort({
      kind: "affordance",
      axis: "prop.frame",
      value: state.prop.subject,
      reason: "the prop's custody has no bound display producer",
      fix: "choose a prop with its own displayed frame or request its travel",
    });
}
