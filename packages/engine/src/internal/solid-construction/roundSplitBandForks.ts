import type {
  AutoMovieVector3Tuple,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidBlend as Blend } from "../../geometry/AutoMovieEngineSolidBlend";
import { AutoMovieEngineSolidVector as Vector } from "../../geometry/AutoMovieEngineSolidVector";
import type { IRoundSplitBandFork } from "./IRoundSplitBandFork";
import type { RoundSplitBandForksCoefficients } from "./RoundSplitBandForksCoefficients";
import { roundSplitBandForksCorrection } from "./roundSplitBandForksCorrection";

/**
 * Round the clock corners a split band carries from its exact loop.
 *
 * The exact loop has a clock corner where a host arc meets the median seam.
 * Carrying that loop with a station weight also carries the derivative jump
 * into the band. Remove the jump of each of its first two clock derivatives
 * using the rounded positive powers of clock distance from the fork.
 *
 * The rounding window grows cubically out of the exact loop, so the first two
 * station derivatives there keep their existing values. It spreads over at
 * most the world distance travelled across the band and the two windows stay
 * disjoint. The loop's carry weight ends through second order at the child.
 */
export function roundSplitBandForks(
  surface: IAutoMovieSolidSurface,
  length: number,
  corners: readonly IRoundSplitBandFork[],
): IAutoMovieSolidSurface {
  const turn: number = 2 * Math.PI;
  const forks = corners.map(({ clock, before, after, rightAtKnot }) => ({
    clock,
    rightAtKnot,
    speed: Math.max(
      Vector.norm(before.d1),
      Vector.norm(after.d1),
      (2 * length) / Math.PI,
    ),
    first: Vector.sub(after.d1, before.d1),
    second: Vector.sub(after.d2, before.d2),
  }));
  function jet(u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> {
    const sampled = surface.jet(u, v);
    if (!sampled.success || u <= 0 || u >= length) return sampled;
    const base = sampled.value;
    const s: number = u / length;
    const h: number = s * (3 - s * (3 - s));
    const dh: number = (3 * (1 - s) ** 2) / length;
    const ddh: number = (-6 * (1 - s)) / (length * length);
    for (const fork of forks) {
      const x: number =
        v - fork.clock - turn * Math.round((v - fork.clock) / turn);
      const width: number = (u * h * h) / fork.speed;
      if (Math.abs(x) >= width) continue;
      const dw: number = (h * h + 2 * u * h * dh) / fork.speed;
      const ddw: number =
        (4 * h * dh + 2 * u * (dh * dh + h * ddh)) / fork.speed;
      const t: number = x / width;
      const positive: boolean = t > 0 || (t === 0 && fork.rightAtKnot);
      const blend: number[][] = Blend.basis((t + 1) / 2);
      const w: number = (1 - s) ** 3 * (1 + 3 * s + 6 * s * s);
      const w1: number = (-30 * s * s * (1 - s) ** 2) / length;
      const w2: number = (-60 * s * (1 - s) * (1 - 2 * s)) / (length * length);
      const carry = ([p, u, v, uu, uv, vv]: RoundSplitBandForksCoefficients): RoundSplitBandForksCoefficients => [
        w * p,
        w * u + w1 * p,
        w * v,
        w * uu + 2 * w1 * u + w2 * p,
        w * uv + w1 * v,
        w * vv,
      ];
      const first = carry(
        roundSplitBandForksCorrection(
          1,
          t,
          width,
          dw,
          ddw,
          blend.map((b, k) => (b[5]! + 2 * b[4]!) / 2 ** k),
          positive,
        ),
      );
      const second = carry(
        roundSplitBandForksCorrection(
          2,
          t,
          width,
          dw,
          ddw,
          blend.map((b, k) => (b[5]! / 2 + 2 * b[4]! + 4 * b[3]!) / 2 ** k),
          positive,
        ),
      );
      const add = (
        value: AutoMovieVector3Tuple,
        k: 0 | 1 | 2 | 3 | 4 | 5,
      ): AutoMovieVector3Tuple =>
        Vector.combine([
          [1, value],
          [first[k], fork.first],
          [second[k], fork.second],
        ]);
      return { ...sampled, value: {
        p: add(base.p, 0),
        u: add(base.u, 1),
        v: add(base.v, 2),
        uu: add(base.uu, 3),
        uv: add(base.uv, 4),
        vv: add(base.vv, 5),
      } };
    }
    return sampled;
  }
  return {
    ...surface,
    jet,
    ...(surface.point === undefined
      ? {}
      : { point: (u: number, v: number) => {
          const sampled = jet(u, v);
          return sampled.success ? { ...sampled, value: sampled.value.p } : sampled;
        } }),
  };
}
