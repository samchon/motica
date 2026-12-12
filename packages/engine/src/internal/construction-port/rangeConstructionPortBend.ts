import type { IAutoMovieConstructionPortLoop } from "@automovie/interface";

import { bendConstructionPortLoop } from "./bendConstructionPortLoop";

/**
 * Bound a port loop's bend in millimetres over phase shares from `-reach` to
 * `reach` of its phase semi-axis: the least and greatest offset of its centre
 * line there. Each cubic span's extremes stand at its ends or where its
 * derivative, a quadratic read exactly from three of its values, vanishes;
 * past the end knots the bend is straight. A straight loop is bounded by zero.
 */
export function rangeConstructionPortBend(
  loop: IAutoMovieConstructionPortLoop,
  reach: number,
): [number, number] {
  const bend: number[] | undefined = loop.bend;
  if (bend === undefined) return [0, 0];
  const read: (phase: number) => [number, number, number] =
    bendConstructionPortLoop(loop);
  const scale: number = loop.sense * loop.semi.phaseRadians;
  /** Read the bend and its slope at a share of the semi-axis. */
  function at(share: number): [number, number] {
    const [c, c1]: [number, number, number] = read(
      loop.centre.phase + share * scale,
    );
    return [c, c1 * scale];
  }
  const shares: number[] = [-reach, reach];
  const n: number = bend.length;
  for (let k: number = 0; k + 1 < n; ++k) {
    const x0: number = -1 + (2 * k) / (n - 1);
    const x1: number = k + 2 === n ? 1 : -1 + (2 * (k + 1)) / (n - 1);
    const from: number = Math.max(x0, -reach);
    const to: number = Math.min(x1, reach);
    if (!(from < to)) continue;
    shares.push(from, to);
    // The span's slope `q(t) = A t^2 + B t + C0`, `t` from 0 at x0 to 1 at x1.
    const s0: number = at(x0)[1];
    const sm: number = at((x0 + x1) / 2)[1];
    const s1: number = at(x1)[1];
    const A: number = 2 * (s0 - 2 * sm + s1);
    const B: number = 4 * sm - 3 * s0 - s1;
    const roots: number[] =
      A === 0
        ? B === 0
          ? []
          : [-s0 / B]
        : ((d: number): number[] =>
            d < 0
              ? []
              : [(-B - Math.sqrt(d)) / (2 * A), (-B + Math.sqrt(d)) / (2 * A)])(
            B * B - 4 * A * s0,
          );
    for (const t of roots) {
      const share: number = x0 + t * (x1 - x0);
      if (share > from && share < to) shares.push(share);
    }
  }
  const values: number[] = shares.map((share: number): number => at(share)[0]);
  return [Math.min(...values), Math.max(...values)];
}
