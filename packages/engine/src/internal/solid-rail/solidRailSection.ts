import type {
  AutoMovieVector3Tuple,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { SOLID_RAIL_ROUNDING } from "./SOLID_RAIL_ROUNDING";
import { SOLID_RAIL_STEPS } from "./SOLID_RAIL_STEPS";
import { solidRailSolveSection } from "./solidRailSolveSection";

/**
 * Solve (S-from).m=0 and |S-from|²=width² from a nearby chart start.
 *
 * `from` and `width` are in mm, `m` a unit plane normal. Null on a failed
 * Newton or degenerate direction; an accepted residual still takes one
 * final unchecked update.
 */
export function solidRailSection(
  surface: IAutoMovieSolidSurface,
  start: readonly [number, number],
  from: Readonly<AutoMovieVector3Tuple>,
  m: Readonly<AutoMovieVector3Tuple>,
  width: number,
): ReturnType<typeof solidRailSolveSection> {
  return solidRailSolveSection(
    surface,
    start,
    from,
    m,
    width,
    SOLID_RAIL_STEPS,
    SOLID_RAIL_ROUNDING,
  );
}
