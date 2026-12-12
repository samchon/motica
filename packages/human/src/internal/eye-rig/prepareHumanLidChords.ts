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
 * offsets): the smallest measured midpoint clearance of the rest lining.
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
  const edges: [number, number, number, boolean, boolean][] = [];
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
    const p: AutoMovieVector3Tuple = points.get(a)!.rest;
    const q: AutoMovieVector3Tuple = points.get(b)!.rest;
    const x: number = (p[0] + q[0]) / 2;
    const y: number = (p[1] + q[1]) / 2;
    const z: number = (p[2] + q[2]) / 2;
    const gap: number = Math.hypot(x, y, z) - radius(x, y, z);
    offset = Math.min(offset, Math.max(0, gap));
    if (gap >= 0) edges.push([a, b, gap, freeA, freeB]);
  }
  return (
    samples: ReadonlyMap<number, IHumanLidSample>,
    surface: (x: number, y: number, z: number) => number,
  ): void => {
    // A virtual sample cannot repair a penetrating endpoint pinned
    // to the closure curve. Reject that binding before solving for
    // the other end with arbitrarily small barycentric weight.
    for (const v of margin.keys()) {
      const point: AutoMovieVector3Tuple = samples.get(v)!.point;
      if (Math.hypot(...point) < surface(...point))
        throw new Error("A pinned posterior eyelid vertex entered the globe");
    }
    for (const [a, b, gap, freeA, freeB] of edges) {
      const p: AutoMovieVector3Tuple = samples.get(a)!.point;
      const q: AutoMovieVector3Tuple = samples.get(b)!.point;
      function clearance(t: number): number {
        const u: number = 1 - t;
        const x: number = u * p[0] + t * q[0];
        const y: number = u * p[1] + t * q[1];
        const z: number = u * p[2] + t * q[2];
        return Math.hypot(x, y, z) - surface(x, y, z);
      }
      let previous: number = -Infinity;
      for (;;) {
        // Use the picometre depth tolerance in addition to Brent's relative tolerance.
        const length: number = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        if (length === 0) break;
        const minimum: AutoMovieEngineMath.IBracketedMinimumResult =
          AutoMovieEngineMath.bracketedMinimum(clearance, 0, 1, 1e-12 / length);
        if (minimum.value >= offset || minimum.value <= previous) break;
        previous = minimum.value;
        const t: number = minimum.at;
        const u: number = 1 - t;
        const x: number = u * p[0] + t * q[0];
        const y: number = u * p[1] + t * q[1];
        const z: number = u * p[2] + t * q[2];
        const mass: number = (freeA ? u * u : 0) + (freeB ? t * t : 0);
        const distance: number = Math.hypot(x, y, z);
        if (mass === 0 || distance === 0) break;
        const scale: number = (gap - minimum.value) / (distance * mass);
        if (freeA) {
          p[0] += x * u * scale;
          p[1] += y * u * scale;
          p[2] += z * u * scale;
        }
        if (freeB) {
          q[0] += x * t * scale;
          q[1] += y * t * scale;
          q[2] += z * t * scale;
        }
      }
    }
  };
}
