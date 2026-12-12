import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionJoin,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidBlendChain,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector as Vector } from "../../geometry/AutoMovieEngineSolidVector";
import { raiseSolidBlendGuidePositive } from "./raiseSolidBlendGuidePositive";

/**
 * Raise a blend's interior without altering either incident owner.
 *
 * Read the lowest traced contact in the guide's direction and use the two
 * rails at that clock to scale the target. Apply the lift at the centre and
 * taper it to zero through second order at both rails.
 */
export function raiseSolidBlendGuide(
  surface: IAutoMovieSolidSurface,
  blend: IAutoMovieSolidBlendChain.IBlend,
  guide: IAutoMovieConstructionJoin.IInteriorGuide,
): IAutoMovieResult<IAutoMovieSolidSurface | null, IAutoMovieGeometryError, null> {
  const direction: AutoMovieVector3Tuple | null = Vector.unit(guide.direction);
  if (direction === null || blend.curve.length === 0)
    return { success: true, value: null };
  let lowest: number = Infinity;
  let clock: number = 0;
  for (const [index, point] of blend.curve.entries()) {
    const height: number = Vector.dot(point, direction);
    if (height < lowest) {
      lowest = height;
      clock = (2 * Math.PI * index) / blend.curve.length;
    }
  }
  const span: number = blend.length;
  const last = surface.jet(span, clock);
  if (!last.success) return last;
  const first = surface.jet(0, clock);
  if (!first.success) return first;
  const chord: number = Vector.norm(
    Vector.sub(last.value.p, first.value.p),
  );
  const lift: number = chord * guide.chordShare;
  // An overflowing chord gives no finite lift.
  if (lift <= 0 || lift === Infinity) return { success: true, value: null };
  const target: number = lowest + lift;
  const transition: number = lift / 5;

  const jet: IAutoMovieSolidSurface["jet"] = (u, v) => {
    const original = surface.jet(u, v);
    if (!original.success || u <= 0 || u >= span) return original;
    const middle = u === span / 2 ? original : surface.jet(span / 2, v);
    if (!middle.success) return middle;
    const base = original.value;
    const centre = middle.value;
    const deficit: number = target - Vector.dot(centre.p, direction);
    if (deficit <= 0) return original;
    const [rise, slope, curvature] = raiseSolidBlendGuidePositive(
      deficit,
      transition,
    );
    const v1: number = -Vector.dot(centre.v, direction);
    const v2: number = -Vector.dot(centre.vv, direction);
    const s: number = u / span;
    const q: number = s * (1 - s);
    const q1: number = 1 - 2 * s;
    const taper: number = 64 * q ** 3;
    const taper1: number = (192 * q * q * q1) / span;
    const taper2: number = (384 * q * (q1 * q1 - q)) / (span * span);
    const along: number = slope * v1;
    return { success: true, value: {
      p: move(base.p, taper * rise),
      u: move(base.u, taper1 * rise),
      v: move(base.v, taper * along),
      uu: move(base.uu, taper2 * rise),
      uv: move(base.uv, taper1 * along),
      vv: move(base.vv, taper * (curvature * v1 * v1 + slope * v2)),
    } };
  };
  const move = (
    point: AutoMovieVector3Tuple,
    amount: number,
  ): AutoMovieVector3Tuple =>
    Vector.add(point, Vector.scale(direction, amount));
  return {
    success: true,
    value: {
      ...surface,
      jet,
      point: (u, v) => {
        const sample = jet(u, v);
        return sample.success ? { success: true, value: sample.value.p } : sample;
      },
    },
  };
}
