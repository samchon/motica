import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import { AutoMovieEngineLoftChain } from "../../../geometry/AutoMovieEngineLoftChain";
import { PROBES } from "./PROBES";
import type { Ring } from "./Ring";

/**
 * Insert stations until neighbouring sections agree within a tolerance.
 *
 * Subdivision stops at `depth`.
 */
export function bisect(
  chain: IAutoMovieLoftChain,
  from: number,
  to: number,
  tolerance: number,
  depth: number = 8,
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const probes: number[] = Array.from(
    { length: PROBES },
    (_: unknown, i: number): number => (2 * Math.PI * i) / PROBES,
  );
  const marks: number[] = [
    from,
    ...chain.layers
      .map((l: IAutoMovieLoftChain.ILayer): number => l.y)
      .filter((y: number): boolean => y > from && y < to),
    to,
  ];
  const out: number[] = [from];
  const warnings: IAutoMovieGeometryError[] = [];
  function at(s: number): IAutoMovieResult<Ring, IAutoMovieGeometryError, null> {
    const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> = AutoMovieEngineLoftChain.ring(chain, s, probes);
    if (ring.warnings !== undefined) warnings.push(...ring.warnings);
    return ring.success || warnings.length === 0 ? ring : { ...ring, warnings };
  }
  function split(
    a: number,
    b: number,
    level: number,
    ra: Ring,
    rb: Ring,
  ): IAutoMovieResult<null, IAutoMovieGeometryError> {
    if (level < depth) {
      const m: number = (a + b) / 2;
      const rm: IAutoMovieResult<Ring, IAutoMovieGeometryError, null> = at(m);
      if (!rm.success) return rm;
      let error: number = 0;
      rm.value.forEach((p: [number, number, number], i: number): void => {
        error = Math.max(
          error,
          Math.hypot(
            p[0] - (ra[i]![0] + rb[i]![0]) / 2,
            p[1] - (ra[i]![1] + rb[i]![1]) / 2,
            p[2] - (ra[i]![2] + rb[i]![2]) / 2,
          ),
        );
      });
      if (error > tolerance) {
        const left: IAutoMovieResult<null, IAutoMovieGeometryError> = split(a, m, level + 1, ra, rm.value);
        return left.success ? split(m, b, level + 1, rm.value, rb) : left;
      }
    }
    out.push(b);
    return { success: true, value: null };
  }
  let last: IAutoMovieResult<Ring, IAutoMovieGeometryError, null> = at(marks[0]!);
  if (!last.success) return last;
  for (let i: number = 1; i < marks.length; i++) {
    const next: IAutoMovieResult<Ring, IAutoMovieGeometryError, null> = at(marks[i]!);
    if (!next.success) return next;
    const interval: IAutoMovieResult<null, IAutoMovieGeometryError> = split(marks[i - 1]!, marks[i]!, 0, last.value, next.value);
    if (!interval.success) return interval;
    last = next;
  }
  return { success: true, value: out, ...(warnings.length === 0 ? {} : { warnings }) };
}
