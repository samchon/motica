import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { unsupported as prepareStepLocomotionUnsupported } from "./unsupported";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** Admit the stepping options the existing level gait supports. */
export function admitOptions(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const modes: readonly IAutoMovieMotionHumanStep.LocomoteMode[] = ["walk", "run", "backpedal", "crouch"];
  if (!modes.includes(props.mode))
    errors.push(...humanValidationFailure(context, [{
      kind: "parameter", axis: "mode", value: props.mode,
      feasible: { kind: "alternatives", values: modes },
      reason: `mode has no "${props.mode}"`,
      fix: `set mode to one of ${modes.join(", ")}`,
    }]).errors);
  if (props.profile !== undefined && props.mode !== "walk")
    errors.push(...prepareStepLocomotionUnsupported(context, "profile", props.profile.kind, "use the measured profile in walk mode").errors);
  if (props.entrain !== undefined && props.mode !== "walk")
    errors.push(...prepareStepLocomotionUnsupported(context, "entrain", null, "entrain a walk").errors);
  if ((props.medium?.length ?? 0) > 0 && props.mode !== "walk")
    errors.push(...prepareStepLocomotionUnsupported(context, "medium", null, "use walk mode through a medium").errors);
  if (props.turn !== undefined && props.turn !== "step")
    errors.push(...humanValidationFailure(context, [{
      kind: "parameter", axis: "turn", value: props.turn,
      feasible: { kind: "alternatives", values: ["step"] },
      reason: `turn has no "${props.turn}"`,
      fix: "set turn to one of step",
    }]).errors);
  if (props.stop === "moving")
    errors.push(...prepareStepLocomotionUnsupported(context, "stop", "moving", "use a rest boundary").errors);
  if (props.load !== undefined)
    errors.push(...prepareStepLocomotionUnsupported(context, "load", null, "omit load for level locomotion").errors);
  return errors.length === 0
    ? { success: true, value: undefined }
    : { success: false, value: null, errors };
}
