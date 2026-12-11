import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanBranchSplit,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanBodySurfaceReadCircular } from "../body-surface-read/humanBodySurfaceReadCircular";
import { humanBodySurfacePhasesWebPhases } from "./humanBodySurfacePhasesWebPhases";

/**
 * A chain's own ring phases: uniform samples plus the pinch phases of the
 * events it parents, so every arc of those events falls on vertices.
 */
export function humanBodySurfacePhasesOwnPhases(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const uniform: number[] = Array.from(
    { length: target.samples },
    (_: unknown, i: number): number => (2 * Math.PI * i) / target.samples,
  );
  const pinches: number[] = context.events
    .filter(
      (e: IAutoMovieHumanBranchEvent): boolean => e.parent === target.name,
    )
    .flatMap((e: IAutoMovieHumanBranchEvent): number[] =>
      e.splits.flatMap((s: IAutoMovieHumanBranchSplit): number[] =>
        s.arcs.flat(),
      ),
    )
    // A whole-ring arc ends at 2pi, the same vertex as phase 0.
    .map((p: number): number => (p >= 2 * Math.PI - 1e-9 ? 0 : p));

  // Merge, dropping uniform phases that nearly coincide with a pinch or with
  // a web's own phases about one.
  const spacing: number = (2 * Math.PI) / target.samples;
  const refined: ReturnType<typeof humanBodySurfacePhasesWebPhases> = humanBodySurfacePhasesWebPhases(
    context,
    target,
    spacing,
  );
  if (!refined.success) return refined;
  const kept: number[] = uniform.filter(
    (t: number): boolean =>
      pinches.every(
        (p: number): boolean =>
          humanBodySurfaceReadCircular(t, p) > 0.25 * spacing,
      ) &&
      refined.value.every(
        (p: number): boolean =>
          humanBodySurfaceReadCircular(t, p) > 0.5 * spacing,
      ),
  );
  const value: number[] = [...new Set([...kept, ...pinches, ...refined.value])].sort(
    (a: number, b: number): number => a - b,
  );
  return { ...refined, value };
}
