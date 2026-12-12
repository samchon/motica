import { AutoMovieEngineSoftBody } from "@automovie/engine";
import type {
  IAutoMovieMeshPiece,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";


/** Bind selected boundary cycles to stable material indices before playback. */
export function prepareHumanPerformanceSoftRims(
  domain: IAutoMovieMotionHumanProp.ISoftDomain,
): IAutoMovieResult<ReadonlyMap<string, readonly number[]> | undefined, IAutoMovieMotionError, ReadonlyMap<string, readonly number[]> | null> {
  if ("lattice" in domain || domain.rims === undefined) return { success: true, value: undefined };
  const named: [string, number][] = Object.entries(domain.rims);
  if (named.length === 0) return { success: true, value: undefined };
  const markers: ReadonlySet<number> = new Set(
    named.map(([, particle]): number => particle),
  );
  const pieces: IAutoMovieMeshPiece[] = AutoMovieEngineSoftBody.measureDomainPieces(
    domain,
  );
  const selected: Map<number, readonly number[] | null> = new Map();
  for (const piece of pieces)
    for (const cycle of piece.boundaryCycles ?? [])
      for (const [offset, particle] of cycle.entries()) {
        if (!markers.has(particle)) continue;
        selected.set(
          particle,
          selected.has(particle)
            ? null
            : cycle.map(
                (_, index): number => cycle[(offset + index) % cycle.length]!,
              ),
        );
      }
  const errors: IAutoMovieMotionError[] = [];
  const rims: Map<string, readonly number[]> = new Map();
  for (const [name, particle] of named) {
    const rim: readonly number[] | undefined | null = selected.get(particle);
    if (rim === undefined || rim === null) {
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: `soft.rims.${name}`,
        value: particle,
        reason: `the material marker on ${domain.id} must belong to one directed boundary cycle`,
        fix: "name a physical particle on the desired opening's boundary",
      }));
      continue;
    }
    rims.set(name, rim);
  }
  return errors.length === 0
    ? { success: true, value: rims }
    : { success: false, value: rims.size === 0 ? null : rims, errors };
}
