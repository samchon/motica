import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import type { IHumanNeckSurfacePath } from "./IHumanNeckSurfacePath";

/**
 * Resolve a bracketed crossing of an actual centre path and a world height.
 * Adjacent principal intervals may report the same endpoint; that one address
 * is retained once. Distinct chain addresses remain distinct and are refused as
 * ambiguous, even when their heights happen to agree.
 */
export function humanNeckSurfacePath(
  chains: readonly IAutoMovieLoftChain[],
  height: number,
): IAutoMovieResult<IHumanNeckSurfacePath, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  function offset(chain: IAutoMovieLoftChain, station: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    const read: ReturnType<typeof AutoMovieEngineLoftChain.placement> =
      AutoMovieEngineLoftChain.placement(chain, station);
    if (read.warnings !== undefined) warnings.push(...read.warnings);
    return read.success
      ? { success: true, value: read.value.axis[1] - height }
      : { ...read, warnings };
  }
  const roots: IHumanNeckSurfacePath[] = [];
  function add(chain: IAutoMovieLoftChain, station: number): void {
    if (
      !roots.some(
        (root: IHumanNeckSurfacePath): boolean =>
          root.chain === chain && Math.abs(root.station - station) <= 1e-6,
      )
    )
      roots.push({ chain, station });
  }

  for (const chain of chains) {
    const initial: ReturnType<typeof offset> = offset(chain, chain.layers[0]!.y);
    if (!initial.success) return initial;
    let previous: number = initial.value;
    for (let i: number = 1; i < chain.layers.length; ++i) {
      let lo: number = chain.layers[i - 1]!.y;
      let hi: number = chain.layers[i]!.y;
      let a: number = previous;
      const next: ReturnType<typeof offset> = offset(chain, hi);
      if (!next.success) return next;
      const b: number = next.value;
      previous = b;
      if (Math.abs(a) <= 1e-6) add(chain, lo);
      if (Math.abs(b) <= 1e-6) add(chain, hi);
      if (Math.abs(a) <= 1e-6 || Math.abs(b) <= 1e-6 || a * b >= 0) continue;

      // A source interval brackets the target; no world-Y/station identity is used.
      for (let iteration: number = 0; iteration < 64; ++iteration) {
        const mid: number = (lo + hi) / 2;
        const measured: ReturnType<typeof offset> = offset(chain, mid);
        if (!measured.success) return measured;
        const value: number = measured.value;
        if (Math.abs(value) <= 1e-6 || hi - lo <= 1e-6) {
          hi = mid;
          lo = mid;
          break;
        }
        if (a * value < 0) hi = mid;
        else {
          lo = mid;
          a = value;
        }
      }
      add(chain, (lo + hi) / 2);
    }
  }
  if (roots.length !== 1)
    return {
      ...humanResultFailure(
        `Exterior display height ${height} has ${roots.length} source crossings`,
        "neck.height",
        height,
        "one crossing on the supplied source paths",
      ),
      warnings,
    };
  return { success: true, value: roots[0]!, warnings };
}
