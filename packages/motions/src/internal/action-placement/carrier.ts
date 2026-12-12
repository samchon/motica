import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieMotionHumanActionKey,
  IAutoMovieIntent,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";


/**
 * The action an intent performed over one rides at its start.
 */
export function carrier(
  entered: (t: number) => IAutoMovieMotionHumanSegment | undefined,
  intent: IAutoMovieIntent,
  start: number,
): IAutoMovieResult<IAutoMovieMotionHumanSegment, IAutoMovieMotionError, null> {
  const name: AutoMovieMotionHumanActionKey = intent.capability;
  const found: IAutoMovieMotionHumanSegment | undefined = entered(start);
  if (found === undefined)
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "base",
      axis: "over",
      value: name,
      reason: `${name} is performed over an action, and ${intent.subject} performs none at ${start.toFixed(2)} s`,
      fix: "append the action that carries the body first, then put self one over it",
    }, start)] };
  return { success: true, value: found };
}
