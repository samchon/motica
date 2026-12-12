import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieResult,
  IAutoMovieStationHermite,
} from "@automovie/interface";

import { AutoMovieEngineStationHermite } from "../../../geometry/AutoMovieEngineStationHermite";
import { horizontal as horizontalLoftFrame } from "../engineLoftFrame/horizontal";
import { interpolate as interpolateLoftFrame } from "../engineLoftFrame/interpolate";
import { rate as rateLoftFrame } from "../engineLoftFrame/rate";
import { owner } from "./owner";

/**
 * Read the source frame, or the component and rotation Hermite between layers.
 */
export function frame(
  chain: IAutoMovieLoftChain,
  s: number,
  lo: number,
  hi: number,
): IAutoMovieResult<IAutoMovieLoftSectionFrame, IAutoMovieGeometryError, null> {
  const layers: readonly IAutoMovieLoftChain.ILayer[] = chain.layers;
  const a: IAutoMovieLoftChain.ILayer = layers[lo]!;
  const b: IAutoMovieLoftChain.ILayer = layers[hi]!;
  const owned = owner(a, b);
  if (!owned.success) return owned;
  const axis = owned.value;
  if (axis !== null) {
    const value: IAutoMovieLoftSectionFrame = axis.at(s);
    return { success: true, value };
  }
  if (
    AutoMovieEngineStationHermite.framed(a) &&
    AutoMovieEngineStationHermite.framed(b)
  ) {
    const ea: IAutoMovieStationHermite.IEnd =
      AutoMovieEngineStationHermite.frameEnd(a);
    const eb: IAutoMovieStationHermite.IEnd =
      AutoMovieEngineStationHermite.frameEnd(b);
    const quintic: boolean =
      ea.curvature !== undefined && eb.curvature !== undefined;
    const w: number[] = AutoMovieEngineStationHermite.weights(
      Math.min(1, Math.max(0, (s - a.y) / (b.y - a.y))),
      b.y - a.y,
      0,
      quintic,
    );
    const value = AutoMovieEngineStationHermite.unflat(
      AutoMovieEngineStationHermite.combine(ea, eb, w),
    );
    return { success: true, value };
  }
  if (
    a.frame === undefined &&
    b.frame === undefined &&
    layers[lo - 1]?.frame === undefined &&
    layers[hi + 1]?.frame === undefined
  )
    return { success: true, value: horizontalLoftFrame(s) };
  function frameOf(k: number): IAutoMovieLoftSectionFrame {
    return (
      layers[k]!.frame ?? horizontalLoftFrame(layers[k]!.y)
    );
  }
  const H: number = b.y - a.y;

  // Preserve the original Catmull-Rom origin tangents and rotation rates.
  function tangent(k: number): AutoMovieVector3Tuple {
    const p: number = Math.max(0, k - 1);
    const n: number = Math.min(layers.length - 1, k + 1);
    const op: AutoMovieVector3Tuple = frameOf(p).origin;
    const on: AutoMovieVector3Tuple = frameOf(n).origin;
    const span: number = layers[n]!.y - layers[p]!.y;
    return [0, 1, 2].map(
      (i: number): number => ((on[i]! - op[i]!) / span) * H,
    ) as AutoMovieVector3Tuple;
  }
  function turn(i: number): AutoMovieVector3Tuple {
    return rateLoftFrame(
      frameOf(i),
      frameOf(i + 1),
      layers[i + 1]!.y - layers[i]!.y,
    );
  }
  function span(i: number): number {
    return layers[i + 1]!.y - layers[i]!.y;
  }
  function velocity(k: number): AutoMovieVector3Tuple {
    const last: number = layers.length - 1;
    let w: AutoMovieVector3Tuple;
    if (last === 1) w = turn(0);
    else if (k === 0 || k === last) {
      const [i0, i1]: [number, number] =
        k === 0 ? [0, 1] : [last - 1, last - 2];
      const r0: AutoMovieVector3Tuple = turn(i0);
      const r1: AutoMovieVector3Tuple = turn(i1);
      const f: number = span(i0) / (span(i0) + span(i1));
      w = [0, 1, 2].map(
        (i: number): number => r0[i]! + (r0[i]! - r1[i]!) * f,
      ) as AutoMovieVector3Tuple;
    } else {
      const r0: AutoMovieVector3Tuple = turn(k - 1);
      const r1: AutoMovieVector3Tuple = turn(k);
      const h0: number = span(k - 1);
      const h1: number = span(k);
      w = [0, 1, 2].map(
        (i: number): number => (h1 * r0[i]! + h0 * r1[i]!) / (h0 + h1),
      ) as AutoMovieVector3Tuple;
    }
    return [w[0] * H, w[1] * H, w[2] * H];
  }
  const value = interpolateLoftFrame(
    frameOf(lo),
    frameOf(hi),
    tangent(lo),
    tangent(hi),
    Math.min(1, Math.max(0, (s - a.y) / H)),
    velocity(lo),
    velocity(hi),
  );
  return { success: true, value };
}
