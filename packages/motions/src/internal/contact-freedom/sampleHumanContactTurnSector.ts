import { AutoMovieEngineFilmTolerance, AutoMovieEngineHingedArmSwivel } from "@automovie/engine";
import type { IAutoMovieMotionContactFreedomSlab } from "@automovie/interface";

/**
 * Read a bounded twist sector at the swivel spacing, then fill the gaps
 * down to film angular resolution. Each stage contains only new angles.
 */
export function* sampleHumanContactTurnSector(
  { turn, bias }: IAutoMovieMotionContactFreedomSlab,
): Iterable<readonly number[]> {
  if (turn === undefined || turn.to <= turn.from) return;
  const { from, to } = turn;
  let spans: number = Math.max(2, Math.ceil((to - from) / AutoMovieEngineHingedArmSwivel.STEP));
  const first: Set<number> = new Set(Array.from(
    { length: spans + 1 },
    (_, index) => index === spans ? to : from + ((to - from) * index) / spans,
  ));
  if (bias !== undefined) first.add(Math.min(to, Math.max(from, bias)));
  yield [...first];

  while ((to - from) / spans > AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE) {
    const half: number = (to - from) / (2 * spans);
    yield Array.from(
      { length: spans },
      (_, index) => from + (2 * index + 1) * half,
    ).filter((angle) => !first.has(angle));
    spans *= 2;
  }
}
