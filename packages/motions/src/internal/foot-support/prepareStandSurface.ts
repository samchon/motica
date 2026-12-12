import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import type { IHumanStandSettle } from "./IHumanStandSettle";

/** Bind the named stance support before preparing tracks or reading its motion. */
export function prepareStandSurface(
  context: IAutoMovieMotionHumanActionContext,
  on: IHumanStandSettle["on"],
): IAutoMovieResult<IAutoMovieMotionHumanPropReader | undefined, IAutoMovieMotionError, null> {
  if (on === undefined) return { success: true, value: undefined };
  const prop: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, on.prop);
  return prop !== undefined
    ? { success: true, value: prop }
    : humanValidationFailure(context, [{
        kind: "affordance",
        axis: "on",
        value: on.prop,
        reason: "the named prop for the stance is absent",
        fix: "name a prop in the performance or omit on to stand on the current support",
      }], 0, context.entry.posture.root);
}
