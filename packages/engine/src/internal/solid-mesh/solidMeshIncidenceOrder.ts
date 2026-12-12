import type { AutoMovieVector2Tuple } from "@automovie/interface";

import { orientSolidChart } from "../solid-chart-mesh/orientSolidChart";

/** Order directions counterclockwise without atan2 or normalization. */
export function solidMeshIncidenceOrder(
  origin: Readonly<AutoMovieVector2Tuple>,
  a: Readonly<AutoMovieVector2Tuple>,
  b: Readonly<AutoMovieVector2Tuple>,
): number {
  const halfA: number =
    a[1] > origin[1] || (a[1] === origin[1] && a[0] >= origin[0]) ? 0 : 1;
  const halfB: number =
    b[1] > origin[1] || (b[1] === origin[1] && b[0] >= origin[0]) ? 0 : 1;
  if (halfA !== halfB) return halfA - halfB;
  return -orientSolidChart(origin, a, b);
}
