import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IWalkPath } from "./IWalkPath";
import type { IWalkPathSegment } from "./IWalkPathSegment";

/**
 * Prepares a fixed floor polyline for reads by horizontal arc length.
 * Parameter points: The fixed floor points in order, world metres; keep them
 * unchanged while the path is read.
 * Returns: The path.
 */
export function prepareWalkPath(points: readonly IAutoMovieVector3[]): IWalkPath {
  const cumulative: number[] = [0];
  for (let i: number = 1; i < points.length; i++)
    cumulative.push(
      cumulative[i - 1]! +
        Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z),
    );
  const length: number = cumulative.at(-1)!;
  const segments: readonly IWalkPathSegment[] = points
    .slice(1)
    .map((point: IAutoMovieVector3, i: number): IWalkPathSegment => {
      const span: number = cumulative[i + 1]! - cumulative[i]!;
      return {
        from: points[i]!,
        start: cumulative[i]!,
        dx: point.x - points[i]!.x,
        dz: point.z - points[i]!.z,
        span,
        squared: span * span,
      };
    });
  // The index of the segment that holds an arc length, the earlier one at a
  // shared point.
  const segmentAt: (s: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(
    cumulative.length,
    (index: number): number => cumulative[index]!,
    "previous",
  );
  function at(s: number): IAutoMovieVector3 {
    const c: number = Math.min(length, Math.max(0, s));
    const segment: IWalkPathSegment = segments[segmentAt(c)]!;
    const u: number = segment.span < 1e-12
      ? 0
      : (c - segment.start) / segment.span;
    return {
      x: segment.from.x + segment.dx * u,
      y: 0,
      z: segment.from.z + segment.dz * u,
    };
  }
  function nearest(point: IAutoMovieVector3): number {
    let best: number = 0;
    let least: number = Infinity;
    for (const segment of segments) {
      const a: IAutoMovieVector3 = segment.from;
      const span: number = segment.span;
      const u: number =
        span < 1e-12
          ? 0
          : Math.min(
              1,
              Math.max(
                0,
                ((point.x - a.x) * segment.dx + (point.z - a.z) * segment.dz) / segment.squared,
              ),
            );
      const d: number = Math.hypot(
        a.x + segment.dx * u - point.x,
        a.z + segment.dz * u - point.z,
      );
      if (d < least) {
        least = d;
        best = segment.start + u * span;
      }
    }
    return best;
  }
  function prepareHeading(width: number): (s: number) => number {
    const w: number = Math.max(width, 1e-3);
    const span: number = 2 * w;
    return (s: number): number => {
      let lo: number = s - w;
      let hi: number = s + w;
      if (lo < 0) [lo, hi] = [0, span];
      if (hi > length) [lo, hi] = [Math.max(0, length - span), length];
      const a: IAutoMovieVector3 = at(lo);
      const b: IAutoMovieVector3 = at(hi);
      return (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI;
    };
  }
  return { length, knots: cumulative, at, nearest, prepareHeading };
}
