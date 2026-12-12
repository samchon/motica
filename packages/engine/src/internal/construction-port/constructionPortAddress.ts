import type { IAutoMovieConstructionPortLoop } from "@automovie/interface";

import { bendConstructionPortLoop } from "./bendConstructionPortLoop";

export function constructionPortAddress(
  loop: IAutoMovieConstructionPortLoop,
  clock: number,
  share: number,
): [number, number] {
  const y0: number = loop.centre.station * 1000;
  const p0: number = loop.centre.phase;
  const a: number = loop.semi.stationMetres * 1000;
  const b: number = loop.semi.phaseRadians;
  const phase: number = p0 + share * loop.sense * b * Math.sin(clock);
  return [
    y0 +
      share * a * Math.cos(clock) +
      (loop.bend === undefined ? 0 : bendConstructionPortLoop(loop)(phase)[0]),
    phase,
  ];
}
