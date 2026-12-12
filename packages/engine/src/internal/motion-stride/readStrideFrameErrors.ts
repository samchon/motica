import type { IAutoMovieConstraintError } from "@automovie/interface";

import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import type { IFrame } from "./IFrame";
import { readStrideError } from "./readStrideError";

/** Collect common authored frame errors before cycle or support queries. */
export function readStrideFrameErrors(
  props: IFrame,
  spacing: number,
  errors: IAutoMovieConstraintError[],
): void {
  const { lift, start, end, foothold }: IFrame = props;
  if (lift < 0)
    errors.push(readStrideError("range", "lift", lift, "A nonnegative swing height.", `the lift ${lift} m is negative`, "Set a nonnegative lift."));
  if (end < start)
    errors.push(readStrideError("temporal", "end", end, `An end second at or after ${start}.`, `the window ends at ${end} s before it starts at ${start} s`, "Move the window's end to or after its start."));
  if (foothold === undefined) return;
  const { radius } = foothold;
  if (radius < 0 || radius === Infinity)
    errors.push(readStrideError("range", "foothold.radius", radius, "A bounded, nonnegative search radius.", `the foothold radius ${radius} m must be bounded and nonnegative`, "Choose a finite radius of at least 0 m."));
  if (spacing < FILM_REFINEMENT)
    errors.push(readStrideError("range", "foothold.spacing", spacing, `Spacing of at least ${FILM_REFINEMENT} m.`, `the foothold spacing ${spacing} m must be at least ${FILM_REFINEMENT} m`, "Increase the foothold search spacing."));
}
