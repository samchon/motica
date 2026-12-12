import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanLidPoint } from "./IHumanLidPoint";
import { measureHumanLidArc } from "./measureHumanLidArc";

/**
 * Carry each material column from the posterior margin to the skin.
 *
 * Korb, Blackie and McNally (2013), PMID 23086372, observed incomplete
 * contact of the keratinized margins in deliberate blinks. Model this
 * by opening the shelf towards the anterior edge.
 *
 * ESTIMATE. Use the measured column depth as the scale of the opening
 * and the local aperture as its signed fraction of the central opening.
 * Linear ruling in clearance and cylindrical arc length preserves the
 * order of the material samples all the way to the rim. The study does
 * not supply a roll angle or validate this proportional profile.
 *
 * @param points Skin positions and the posterior blink binding.
 * @param columns Vertices grouped by their port angle.
 * @param coordinates Owner, station and port angle per vertex.
 * @param opening Signed opening at each posterior vertex, radians.
 * @param width Opening over the pupil, radians.
 * @param host Vertices on the skin side of the strip.
 */
export function prepareHumanLidShelf(
  points: ReadonlyMap<number, IHumanLidPoint>,
  columns: ReadonlyMap<number, number[]>,
  coordinates: ArrayLike<number>,
  opening: ReadonlyMap<number, number>,
  width: number,
  host: ReadonlySet<number>,
): void {
  function rest(v: number): AutoMovieVector3Tuple {
    return points.get(v)!.rest;
  }
  // The two ends are in different owner charts from the strip. Pair
  // across the joins by Euclidean nearest neighbour in the rest mesh.
  function nearest(v: number, candidates: Iterable<number>): number {
    const [x, y, z]: AutoMovieVector3Tuple = rest(v);
    let distance: number = Infinity;
    let index: number = -1;
    for (const k of candidates) {
      const p: AutoMovieVector3Tuple = rest(k);
      const d: number = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2;
      if (d < distance) {
        index = k;
        distance = d;
      }
    }
    if (index < 0) throw new Error("The eyelid strip has no boundary");
    return index;
  }
  for (const row of columns.values()) {
    row.sort((a: number, b: number): number => coordinates[3 * b + 1]! - coordinates[3 * a + 1]!);
    const start: number = nearest(row[0]!, opening.keys());
    const end: number = nearest(row[row.length - 1]!, host);
    const arc: number[] = [start, ...row, end];
    const lengths: Float64Array = measureHumanLidArc(arc, rest);
    const length: number = lengths[arc.length - 1]!;
    if (length === 0) throw new Error("The lid shelf has no depth");
    const first: IHumanLidPoint = points.get(start)!;
    const last: IHumanLidPoint = points.get(end)!;
    const depth: number = last.gap - first.gap;
    const angle: number = depth * opening.get(start)! /
      (width * Math.hypot(first.rest[0], first.rest[1]));
    for (let i: number = 1; i < arc.length; ++i) {
      const point: IHumanLidPoint = points.get(arc[i]!)!;
      const t: number = lengths[i]! / length;
      point.spread = first.latitude + first.spread - point.latitude;
      point.turn = first.turn;
      point.roll = first.elevation + t * angle - point.elevation;
      point.lift = first.gap + t * depth - point.gap;
    }
  }
}
