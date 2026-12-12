import { AutoMovieEngineMath } from "@automovie/engine";
import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanLidPoint } from "./IHumanLidPoint";
import type { IHumanLidSample } from "./IHumanLidSample";

/**
 * Bind virtual collision samples along the lining's edges.
 *
 * The shortest radius of the chord and the least clearance from a
 * nonspherical globe can occur at different parameters. Minimize clearance
 * along the chord by Brent's method (1973, chapter 5). At a penetration,
 * distribute the displacement back to the two endpoints by barycentric
 * weight divided by the sum of squared free weights (PhysX 5e42a5f1,
 * SwCollision::collideVirtualParticles, and PositionBasedDynamics 10a70bc1,
 * solve_EdgePointDistanceConstraint). The posterior margin is pinned.
 * Re-evaluate the minimum after each projection since its location can move.
 *
 * Derived contact offset (PhysX, Advanced Collision Detection, shape
 * offsets): the least clearance over the closed edges at rest.
 * This leaves the thinnest available film between a chord and the globe,
 * including when the adjacent triangle extends inward past that chord.
 * If a coarse rest mesh already pierces the globe, it supports no positive
 * offset. Its intersecting chords cannot supply a seated contact target.
 *
 * @param points Material samples around the globe.
 * @param indices Lining triangles in skin vertex indices.
 * @param margin Posterior vertices subject to the blink constraint.
 * @param radius Globe radius at rest.
 * @returns The projection of a posed lining, in place.
 */
export function prepareHumanLidChords(
  points: ReadonlyMap<number, IHumanLidPoint>,
  indices: readonly number[],
  margin: ReadonlyMap<number, number>,
  radius: (x: number, y: number, z: number) => number,
): (
  samples: ReadonlyMap<number, IHumanLidSample>,
  surface: (x: number, y: number, z: number) => number,
) => void {
  function nearest(
    p: AutoMovieVector3Tuple,
    q: AutoMovieVector3Tuple,
    start: number,
    end: number,
    surface: typeof radius,
  ): AutoMovieEngineMath.IBracketedMinimumResult {
    // Brent samples the interior. Include the two endpoints explicitly
    // as for Three.js Line3.closestPointToPointParameter with clamping.
    const length: number = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (length === 0) return { at: 0, value: start };
    function clearance(t: number): number {
      const u: number = 1 - t;
      const x: number = u * p[0] + t * q[0];
      const y: number = u * p[1] + t * q[1];
      const z: number = u * p[2] + t * q[2];
      return Math.hypot(x, y, z) - surface(x, y, z);
    }
    // Convert the picometre depth resolution to a fraction of this edge.
    const inner: AutoMovieEngineMath.IBracketedMinimumResult =
      AutoMovieEngineMath.bracketedMinimum(clearance, 0, 1, 1e-12 / length);
    if (start <= inner.value && start <= end) return { at: 0, value: start };
    if (end <= inner.value) return { at: 1, value: end };
    return inner;
  }
  const edges: [number, number, boolean, boolean][] = [];
  let offset: number = Infinity;
  const seen: Map<number, Set<number>> = new Map();
  for (let i: number = 0; i < indices.length; ++i) {
    const a: number = indices[i]!;
    const b: number = indices[i % 3 === 2 ? i - 2 : i + 1]!;
    const first: number = Math.min(a, b);
    const last: number = Math.max(a, b);
    const neighbours: Set<number> = seen.get(first) ?? new Set();
    if (neighbours.has(last)) continue;
    neighbours.add(last);
    seen.set(first, neighbours);
    const freeA: boolean = !margin.has(a);
    const freeB: boolean = !margin.has(b);
    if (!freeA && !freeB) continue;
    const p: IHumanLidPoint = points.get(a)!;
    const q: IHumanLidPoint = points.get(b)!;
    const gap: number = nearest(p.rest, q.rest, p.gap, q.gap, radius).value;
    offset = Math.min(offset, Math.max(0, gap));
    if (gap >= 0) edges.push([a, b, freeA, freeB]);
  }
  return (
    samples: ReadonlyMap<number, IHumanLidSample>,
    surface: (x: number, y: number, z: number) => number,
  ): void => {
    // A virtual sample cannot repair a penetrating endpoint pinned
    // to the closure curve. Reject that binding before solving for
    // the other end with arbitrarily small barycentric weight.
    const clearance: Map<number, number> = new Map();
    function gap(v: number): number {
      const known: number | undefined = clearance.get(v);
      if (known !== undefined) return known;
      const point: AutoMovieVector3Tuple = samples.get(v)!.point;
      const value: number = Math.hypot(...point) - surface(...point);
      clearance.set(v, value);
      return value;
    }
    for (const v of margin.keys())
      if (gap(v) < 0)
        throw new Error("A pinned posterior eyelid vertex entered the globe");
    for (const [a, b, freeA, freeB] of edges) {
      const p: AutoMovieVector3Tuple = samples.get(a)!.point;
      const q: AutoMovieVector3Tuple = samples.get(b)!.point;
      // The margin can move closer during closure. Its own clearance
      // limits the offset attainable by the free end of this edge.
      const target: number = Math.min(offset, freeA ? Infinity : gap(a), freeB ? Infinity : gap(b));
      let previous: number = -Infinity;
      for (;;) {
        const minimum: AutoMovieEngineMath.IBracketedMinimumResult =
          nearest(p, q, gap(a), gap(b), surface);
        if (minimum.value >= target || minimum.value <= previous) break;
        previous = minimum.value;
        const t: number = minimum.at;
        const u: number = 1 - t;
        const x: number = u * p[0] + t * q[0];
        const y: number = u * p[1] + t * q[1];
        const z: number = u * p[2] + t * q[2];
        const mass: number = (freeA ? u * u : 0) + (freeB ? t * t : 0);
        const distance: number = Math.hypot(x, y, z);
        if (mass === 0 || distance === 0) break;
        const scale: number = (target - minimum.value) / (distance * mass);
        if (freeA) {
          clearance.delete(a);
          p[0] += x * u * scale;
          p[1] += y * u * scale;
          p[2] += z * u * scale;
        }
        if (freeB) {
          clearance.delete(b);
          q[0] += x * t * scale;
          q[1] += y * t * scale;
          q[2] += z * t * scale;
        }
      }
    }
  };
}
