import type { Prop } from "../../Prop";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** A requested prop frame needs a producer in the display batch. */
export function admitDisplayPropFrame(state: Prop): IAutoMovieResult<true, IAutoMovieMotionError, null> {
  if (
    state.tethered.length !== 0 ||
    (state.prop.motion === undefined &&
      state.grips?.some((grip): boolean => grip.mount !== undefined) === true)
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop.frame",
      value: state.prop.subject,
      reason: "the prop's custody has no bound display producer",
      fix: "choose a prop with its own displayed frame or request its travel",
    });
  return { success: true, value: true };
}
