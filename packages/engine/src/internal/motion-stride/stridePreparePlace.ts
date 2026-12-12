import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionGround,
  IAutoMovieMotionStride,
} from "@automovie/interface";

import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import type { IIndexed } from "./IIndexed";
import { LEVEL } from "./LEVEL";
import { prepareFoot } from "./prepareFoot";
import { readStrideError } from "./readStrideError";
import { readStrideFrameErrors } from "./readStrideFrameErrors";

/**
 * Prepare one limb's swings between stances given as windows of film seconds, as
 * a pure function of time: for a limb whose touchdown and duty change from
 * stride to stride, as a legged law's stances do across a change of gait or
 * at a square halt.
 */
export function stridePreparePlace(
  props: IAutoMovieMotionStride.IPlace,
): IAutoMovieMotionStride.IResult {
  const errors: IAutoMovieConstraintError[] = [];
  if (props.stances.length === 0)
    errors.push(readStrideError("range", "stances", 0, "At least one stance window.", "no stance window is given", "Supply a stance window."));
  const windows: IIndexed[] = [];
  for (const [index, window] of props.stances.entries()) {
    if (window.end < window.start)
      errors.push(readStrideError("temporal", `stances[${index}].end`, window.end, `A lift-off at or after ${window.start} s.`, `stance ${index} lifts at ${window.end} s before it lands at ${window.start} s`, "Move the stance end to or after its start."));
    const previous: IIndexed | undefined = windows.at(-1);
    if (previous !== undefined && window.start < previous.end)
      errors.push(readStrideError("temporal", `stances[${index}].start`, window.start, `A touchdown at or after ${previous.end} s.`, `stance ${index} lands at ${window.start} s before stance ${previous.index} lifts at ${previous.end} s`, "Move the stance after the preceding window."));
    windows.push({ index, start: window.start, end: window.end });
  }
  const spacing: number = props.foothold?.spacing ?? FILM_REFINEMENT;
  readStrideFrameErrors(props, spacing, errors);
  if (errors.length !== 0) return { success: false, value: null, errors };
  const ground: IAutoMovieMotionGround = props.ground ?? LEVEL;
  return prepareFoot(props, ground, windows, spacing);
}
