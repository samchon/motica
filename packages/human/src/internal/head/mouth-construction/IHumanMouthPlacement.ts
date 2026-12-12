import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanTrunkChartPoint } from "../../native-body/port-loop/IHumanTrunkChartPoint";

/**
 * What the mouth reads from a placed head: its landmarks and the host's
 * straight trunk chart, which seeds every reading of the host's surface.
 */
export interface IHumanMouthPlacement {
  /** A named landmark, world mm: `stomion`, `cheilion`, `labraleInferius`, `subnasale`, `cervical` and `globe`. */
  readonly point: (name: string) => AutoMovieVector3Tuple;

  /** The host's chart coordinates of a world point, mm; phase is `atan2(v, u)`. */
  readonly chart: (p: readonly number[]) => IHumanTrunkChartPoint;
}
