import type { IQuadrupedRootCircle } from "./IQuadrupedRootCircle";

/**
 * Project the forelimb boundary arrangement onto the travel axis.
 *
 * A vertical section gains or loses a branch at a circle's z extremum.
 * Two branches change order only where their circles intersect. Between
 * consecutive events the sections therefore meet the same forelimb cells,
 * even when neither side's admissible set is connected. Keep tangencies
 * as individual cuts. Coincident boundaries have the same two extrema.
 *
 * The chord midpoint is the radical axis projected onto the centre line,
 * and the half chord follows by Pythagoras. See Weisstein, Circle-Circle
 * Intersection, equations 5–9, https://mathworld.wolfram.com/Circle-CircleIntersection.html.
 */
export function cutsQuadrupedForeTravel(
  circles: readonly IQuadrupedRootCircle[],
): number[] {
  const cuts: number[] = [];
  for (const [i, a] of circles.entries()) {
    cuts.push(a.z - a.radius, a.z + a.radius);
    for (let j: number = 0; j < i; ++j) {
      const b: IQuadrupedRootCircle = circles[j]!;
      const dy: number = b.y - a.y;
      const dz: number = b.z - a.z;
      const distance: number = Math.hypot(dy, dz);
      if (distance === 0 || distance > a.radius + b.radius ||
          distance < Math.abs(a.radius - b.radius)) continue;
      const along: number =
        (distance * distance + (a.radius - b.radius) * (a.radius + b.radius)) /
        (2 * distance);
      const centre: number = a.z + along * (dz / distance);
      const half: number = Math.sqrt(Math.max(0, (a.radius - along) * (a.radius + along)));
      const delta: number = half * (dy / distance);
      cuts.push(centre - delta, centre + delta);
    }
  }
  return cuts;
}
