import type {
  AutoMovieVector2Tuple,
  IAutoMoviePlanarPoint,
} from "@automovie/interface";

import { orientSolidChart } from "../solid-chart-mesh/orientSolidChart";

export function pointInPlanarRing(
  point: IAutoMoviePlanarPoint,
  ring: readonly IAutoMoviePlanarPoint[],
): boolean {
  let inside: boolean = false;
  const probe: AutoMovieVector2Tuple = [point.x, point.y];
  for (let index: number = 0; index < ring.length; ++index) {
    const from: IAutoMoviePlanarPoint = ring[index]!;
    const to: IAutoMoviePlanarPoint = ring[(index + 1) % ring.length]!;
    const upward: boolean = to.y > probe[1];
    if (from.y > probe[1] === upward) continue;
    const side: number = orientSolidChart(
      [from.x, from.y],
      [to.x, to.y],
      probe,
    );
    if (upward ? side > 0 : side < 0) inside = !inside;
  }
  return inside;
}
