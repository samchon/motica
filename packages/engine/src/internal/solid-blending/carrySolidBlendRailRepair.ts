import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector as Vector } from "../../geometry/AutoMovieEngineSolidVector";
import type { ICarrySolidBlendRailChart } from "./ICarrySolidBlendRailChart";
import type { BlendRailRibbonReader } from "./BlendRailRibbonReader";
import { carrySolidBlendRailRibbon } from "./carrySolidBlendRailRibbon";
import { carrySolidBlendRailSquare } from "./carrySolidBlendRailSquare";
import { carrySolidBlendRailWeight } from "./carrySolidBlendRailWeight";

/**
 * A reversed transverse jet cannot be patched locally into the old strip.
 * Blend shorter co-normal continuations from both rails across the full
 * span.
 */
export function carrySolidBlendRailRepair(
  strip: IAutoMovieSolidSurface,
  span: number,
  parent: IAutoMovieSolidSurface,
  part: IAutoMovieSolidSurface,
  from: ICarrySolidBlendRailChart,
  to: ICarrySolidBlendRailChart,
  widths: readonly number[],
  startSign: number,
  endSign: number,
): IAutoMovieResult<IAutoMovieSolidSurface | null, IAutoMovieGeometryError, null> {
  const first = carrySolidBlendRailSquare(parent, from, widths, startSign);
  if (!first.success) return first;
  const last = carrySolidBlendRailSquare(part, to, widths, endSign);
  if (!last.success) return last;
  const across = first.value;
  const beyond = last.value;
  if (across === null || beyond === null)
    return { success: true, value: null };
  // Hestenes' cross parameter reaches 0.4 at the other side of the strip.
  const left: BlendRailRibbonReader | null = carrySolidBlendRailRibbon(
    parent,
    from,
    across,
    0.4,
  );
  const right: BlendRailRibbonReader | null = carrySolidBlendRailRibbon(
    part,
    to,
    beyond,
    0.4,
  );
  if (left === null || right === null) return { success: true, value: null };
  const jet: IAutoMovieSolidSurface["jet"] = (u, c) => {
    const s: number = u / span;
    if (s < 0 || s > 1) return strip.jet(u, c);
    const first = left(s, c);
    if (!first.success) return first;
    const last = right(1 - s, c);
    if (!last.success) return last;
    const a = first.value;
    const b = last.value;
    const [w, d1, d2] = carrySolidBlendRailWeight(s);
    const d: number = d1 / span;
    const dd: number = d2 / (span * span);
    const dx = Vector.sub(b.p, a.p);
    return { success: true, value: {
      p: Vector.combine([
        [1 - w, a.p],
        [w, b.p],
      ]),
      u: Vector.combine([
        [(1 - w) / span, a.s],
        [-w / span, b.s],
        [d, dx],
      ]),
      v: Vector.combine([
        [1 - w, a.v],
        [w, b.v],
      ]),
      uu: Vector.combine([
        [(1 - w) / (span * span), a.ss],
        [w / (span * span), b.ss],
        [(-2 * d) / span, Vector.add(a.s, b.s)],
        [dd, dx],
      ]),
      uv: Vector.combine([
        [(1 - w) / span, a.sv],
        [-w / span, b.sv],
        [d, Vector.sub(b.v, a.v)],
      ]),
      vv: Vector.combine([
        [1 - w, a.vv],
        [w, b.vv],
      ]),
    } };
  };
  return {
    success: true,
    value: {
      ...strip,
      jet,
      point: (u, v) => {
        const sampled = jet(u, v);
        return sampled.success ? { success: true, value: sampled.value.p } : sampled;
      },
    },
  };
}
