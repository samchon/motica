import type { AutoMovieVector2Tuple, IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidCycle } from "@automovie/interface";

import { solidCycleRead } from "../solid-cycle/solidCycleRead";

/** Compare the cycle's classifications on either side of the rail. */
export function keepsSolidClipSide(
  cycle: IAutoMovieSolidCycle.ICycle,
  centre: AutoMovieVector2Tuple,
  direction: AutoMovieVector2Tuple,
  side: number,
  period: number | undefined,
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  const x: number = side * direction[0];
  const y: number = side * direction[1];
  const inside: ReturnType<typeof solidCycleRead> = solidCycleRead(cycle, centre[0] + x, centre[1] + y, period);
  if (!inside.success || !inside.value) return inside;
  const outside: ReturnType<typeof solidCycleRead> = solidCycleRead(cycle, centre[0] - x, centre[1] - y, period);
  return outside.success ? { ...outside, value: !outside.value } : outside;
}
