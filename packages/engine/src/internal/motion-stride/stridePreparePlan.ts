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
 * Prepare one limb's stances and swings over a window, as a pure function of
 * time.
 */
export function stridePreparePlan(
  props: IAutoMovieMotionStride.IProps,
): IAutoMovieMotionStride.IResult {
  const errors: IAutoMovieConstraintError[] = [];
  const touchdown: number = props.footfall.touchdown;
  const duty: number = props.footfall.duty;
  if (duty <= 0 || duty >= 1)
    errors.push(readStrideError("range", "footfall.duty", duty, "A duty factor in (0, 1).", `the duty factor ${duty} is not inside (0, 1)`, "Set the stance's fraction of the cycle strictly between 0 and 1."));
  if (touchdown < 0 || touchdown >= 1)
    errors.push(readStrideError("range", "footfall.touchdown", touchdown, "A touchdown share in [0, 1).", `the touchdown share ${touchdown} is not inside [0, 1)`, "Set the touchdown phase at or above 0 and below 1."));
  const spacing: number = props.foothold?.spacing ?? FILM_REFINEMENT;
  readStrideFrameErrors(props, spacing, errors);
  if (errors.length !== 0) return { success: false, value: null, errors };
  const ground: IAutoMovieMotionGround = props.ground ?? LEVEL;

  // Include the stances that bound a swing at either end of the window.
  const first: number = Math.floor(props.cycle.turns(props.start) - touchdown);
  const ending: number = Math.floor(props.cycle.turns(props.end) - touchdown);
  let last: number = ending;
  const stances: IIndexed[] = [];
  for (let index: number = first; index <= last; ++index) {
    const start: number = props.cycle.when(index + touchdown);
    // A stopped cycle never reaches this touchdown or any later one.
    if (start === Infinity) break;
    const end: number = props.cycle.when(index + touchdown + duty);
    stances.push({ index, start, end });
    if (index === ending && end <= props.end) ++last;
  }
  return prepareFoot(props, ground, stances, spacing);
}
