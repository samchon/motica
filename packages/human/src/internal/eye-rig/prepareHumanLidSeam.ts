import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanLidPoint } from "./IHumanLidPoint";
import { matchHumanLidArcs } from "./matchHumanLidArcs";
import { measureHumanLidArc } from "./measureHumanLidArc";

/**
 * Bind the two posterior edges to one blink curve.
 *
 * mGear a7dd1292, facial_rigger/eye_rigger.py, midTarget. Both lids
 * approach a shared intermediate arc. The helpers' common turn places it
 * in the eye. Here the input arcs have unequal sampling. Match normalized
 * arc lengths, average elevation and clearance at each pair, and spread
 * the pairs along the angular interval between canthi. Extra vertices
 * retain their share of the chord between consecutive pairs.
 *
 * @param margins Posterior paths from one canthus to the other.
 * @param points Eye-centred surface samples, updated with angular changes.
 * @param matched Receives coincident vertices of the common blink curve.
 * @param splits Receives the extra vertex, two anchors and chord fraction.
 * @param opening Receives the signed angular opening for the shelf.
 * @returns Midpoint elevation and angular opening over the pupil, radians.
 */
export function prepareHumanLidSeam(
  margins: readonly [readonly number[], readonly number[]],
  points: ReadonlyMap<number, IHumanLidPoint>,
  matched: Map<number, number>,
  splits: [number, number, number, number][],
  opening: Map<number, number>,
): [number, number] {
  function rest(v: number): AutoMovieVector3Tuple {
    return points.get(v)!.rest;
  }
  function fractions(arc: readonly number[]): Float64Array {
    const path: Float64Array = measureHumanLidArc(arc, rest);
    const length: number = path[path.length - 1]!;
    if (length === 0) throw new Error("The posterior lid has zero length");
    for (let i: number = 0; i < path.length; ++i) path[i]! /= length;
    return path;
  }
  function pupil(arc: readonly number[]): number {
    for (let i: number = 1; i < arc.length; ++i) {
      const p: IHumanLidPoint = points.get(arc[i - 1]!)!;
      const q: IHumanLidPoint = points.get(arc[i]!)!;
      if (p.latitude <= 0 && q.latitude > 0)
        return p.elevation - p.latitude * (q.elevation - p.elevation) /
          (q.latitude - p.latitude);
    }
    throw new Error("The posterior eyelid does not cross the gaze axis");
  }
  const [a, b]: typeof margins = margins;
  const left: number = points.get(a[0]!)!.latitude;
  const right: number = points.get(a[a.length - 1]!)!.latitude;
  const u: Float64Array = fractions(a);
  const v: Float64Array = fractions(b);
  const pairs: [number, number][] = matchHumanLidArcs(u, v);
  pairs.push([a.length - 1, b.length - 1]);
  const first: IHumanLidPoint = points.get(a[0]!)!;
  opening.set(a[0]!, 0);
  let lastElevation: number = first.elevation;
  let lastLatitude: number = left;
  let lastOpening: number = 0;
  let previousA: number = 0;
  let previousB: number = 0;
  for (const [i, j] of pairs) {
    if (a[i] !== b[j]) matched.set(b[j]!, a[i]!);
    const p: IHumanLidPoint = points.get(a[i]!)!;
    const q: IHumanLidPoint = points.get(b[j]!)!;
    const elevation: number = (p.elevation + q.elevation) / 2;
    const latitude: number = left + (right - left) * (u[i]! + v[j]!) / 2;
    const width: number = p.elevation - q.elevation;
    const gap: number = (p.gap + q.gap) / 2;
    for (const [arc, t, start, stop, sign] of [
      [a, u, previousA, i, 1],
      [b, v, previousB, j, -1],
    ] as const) {
      const span: number = t[stop]! - t[start]!;
      for (let k: number = start + 1; k <= stop; ++k) {
        const vertex: number = arc[k]!;
        const point: IHumanLidPoint = points.get(vertex)!;
        const f: number = span > 0 ? (t[k]! - t[start]!) / span : 1;
        point.spread = lastLatitude + f * (latitude - lastLatitude) - point.latitude;
        point.turn = lastElevation + f * (elevation - lastElevation) - point.elevation;
        if (k === stop) point.lift = gap - point.gap;
        else splits.push([vertex, arc[start]!, arc[stop]!, f]);
        opening.set(vertex, sign * (lastOpening + f * (width - lastOpening)));
      }
    }
    previousA = i;
    previousB = j;
    lastOpening = width;
    lastElevation = elevation;
    lastLatitude = latitude;
  }
  const x: number = pupil(a);
  const y: number = pupil(b);
  if (x === y) throw new Error("The posterior eyelids already meet at the pupil");
  return [(x + y) / 2, Math.abs(x - y)];
}
