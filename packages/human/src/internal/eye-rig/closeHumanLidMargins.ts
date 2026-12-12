import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanLidSample } from "./IHumanLidSample";
import { matchHumanLidArcs } from "./matchHumanLidArcs";
import { measureHumanLidArc } from "./measureHumanLidArc";

/**
 * Find a common polyline for the posterior edges at a blink stop. A column's
 * anterior shelf can already touch while its posterior edges remain apart.
 * PCL fd39f32a, CorrespondenceEstimation::determineReciprocalCorrespondences:
 * a point on each arc must be the other's nearest neighbour. The distance
 * here is lateral, since the lids approach in height. The arcs can double
 * back near a canthus, so match all samples, keeping the anchors in order.
 *
 * PositionBasedDynamics 10a70bc1, solve_DistanceConstraint: with equal
 * inverse masses, unit stiffness and zero rest separation the two projected
 * positions meet at their midpoint. The rest of each arc retains its share
 * of the length between anchors (Three.js 7e89746a Curve.getLengths,
 * accumulating Euclidean chords of an open path). Both sides trace the same
 * segments even when their sampling densities differ.
 *
 * @param margins The two paths in lateral order at rest.
 * @param samples The posed samples about the globe.
 * @returns Height and lateral position for each posterior vertex in metres.
 */
export function closeHumanLidMargins(
  margins: readonly [readonly number[], readonly number[]],
  samples: ReadonlyMap<number, IHumanLidSample>,
): Map<number, [number, number]> {
  const [a, b]: typeof margins = margins;
  const result: Map<number, [number, number]> = new Map();
  function z(v: number): number {
    return samples.get(v)!.point[2];
  }
  function y(v: number): number {
    return samples.get(v)!.point[1];
  }
  function point(v: number): AutoMovieVector3Tuple {
    return samples.get(v)!.point;
  }
  const lengthA: Float64Array = measureHumanLidArc(a, point);
  const lengthB: Float64Array = measureHumanLidArc(b, point);
  let lastZ: number = z(a[0]!);
  let lastY: number = y(a[0]!);
  const end: number = z(a[a.length - 1]!);
  let previousA: number = 0;
  let previousB: number = 0;
  function join(i: number, j: number, lateral: number): void {
    const height: number = (y(a[i]!) + y(b[j]!)) / 2;
    for (const [arc, distances, begin, finish] of [
      [a, lengthA, previousA, i],
      [b, lengthB, previousB, j],
    ] as const) {
      const span: number = distances[finish]! - distances[begin]!;
      for (let k: number = begin + 1; k <= finish; ++k) {
        const t: number = span > 0 ? (distances[k]! - distances[begin]!) / span : 1;
        result.set(arc[k]!, [
          (1 - t) * lastY + t * height,
          (1 - t) * lastZ + t * lateral,
        ]);
      }
    }
    previousA = i;
    previousB = j;
    lastZ = lateral;
    lastY = height;
  }
  result.set(a[0]!, [lastY, lastZ]);
  const lateralA: number[] = a.map(z);
  const lateralB: number[] = b.map(z);
  for (const [i, j] of matchHumanLidArcs(lateralA, lateralB)) {
    if (j <= previousB) continue;
    const lateral: number = (lateralA[i]! + lateralB[j]!) / 2;
    if (lastZ < lateral && lateral < end) join(i, j, lateral);
  }
  join(a.length - 1, b.length - 1, end);
  return result;
}
