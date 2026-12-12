import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieMotionHumanActionKey,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";


/**
 * An action starts within the film and no earlier than the one before it.
 */
export function prepareAdmitStart(
  name: AutoMovieMotionHumanActionKey,
  previous: Pick<IAutoMovieMotionHumanSegment, "name" | "entryTime"> | undefined,
  floor: number,
): (start: number) => IAutoMovieResult<null, IAutoMovieMotionError> {
  return (start: number): IAutoMovieResult<null, IAutoMovieMotionError> => {
    if (start >= floor - 1e-9) return { success: true, value: null };
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "cut",
      axis: "sync",
      value: start,
      feasible: {
        kind: "range",
        minimum: Math.max(0, floor),
        maximum: null,
        unit: "s",
      },
      reason: `${name} would start at ${start.toFixed(2)} s, before ${
        start < -1e-9 || previous === undefined
          ? "the film begins"
          : `${previous.name} begins at ${previous.entryTime.toFixed(2)} s`
      }`,
      fix: "align it to a later instant, or give it a smaller negative offset",
    }, start)] };
  };
}
