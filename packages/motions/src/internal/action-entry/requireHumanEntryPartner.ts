import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import type {
  AutoMovieMotionHumanEntry,
} from "../../authoring/AutoMovieMotionHumanEntry";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Require a named performer other than the acting subject. */
export function requireHumanEntryPartner(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanEntry.IPartner,
): IAutoMovieResult<string, IAutoMovieMotionError, null> {
  if (props.partner !== undefined && props.partner !== context.subject)
    return { success: true, value: props.partner };
  return humanValidationFailure(context, [{
    kind: "participant",
    axis: props.axis,
    value: props.partner ?? null,
    reason:
      props.partner === undefined
        ? "the act needs another performer, and none is named"
        : `${context.subject} cannot act with itself`,
    fix: `set ${props.axis} to another performer`,
  }]);
}
