import type {
  IAutoMovieErrorRange,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { createHumanRangeRefusal } from "./createHumanRangeRefusal";
import { toHumanMotionError } from "./toHumanMotionError";

/** Admit a number within the authored range's endpoint and step rules. */
export function admitHumanNumericRange(
  axis: string,
  value: number,
  feasible: IAutoMovieErrorRange,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const { minimum, maximum, open, whole }: IAutoMovieErrorRange = feasible;
  const excludesMinimum: boolean = open === "minimum" || open === "both";
  const excludesMaximum: boolean = open === "maximum" || open === "both";
  const above: boolean = minimum === null || (excludesMinimum ? value > minimum : value >= minimum);
  const below: boolean = maximum === null || (excludesMaximum ? value < maximum : value <= maximum);
  if (above && below && (!whole || Number.isInteger(value))) return { success: true, value };
  return {
    success: false,
    value: null,
    errors: [createHumanRangeRefusal(axis, value, feasible, toHumanMotionError)],
  };
}
