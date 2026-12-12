import type { IAutoMovieMotionHumanArmPlanned } from "@automovie/interface";

import { readHumanArmFrameGrid } from "./readHumanArmFrameGrid";

/**
 * A span's frame grid, seconds: the span's four instants and its knots
 * (`ISpan.knots`) inside it are instants of the grid (`readHumanArmFrameGrid`),
 * so a constrained instant is a waypoint. With no knots it is the phrases' own
 * grid.
 * Parameter span: The span, with its knots.
 * Returns: The grid, ascending, from the start to the end.
 */
export function humanArmTrajectoryGrid(span: IAutoMovieMotionHumanArmPlanned.ISpan): number[] {
  return readHumanArmFrameGrid(
    span.start,
    ...[span.ready, span.relax, ...(span.knots ?? []), span.end]
      .filter((t: number): boolean => t <= span.end)
      .sort((a: number, b: number): number => a - b),
  );
}
