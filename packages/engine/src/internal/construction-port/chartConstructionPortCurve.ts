import type {
  IAutoMovieConstructionPortCurve,
  IAutoMovieConstructionPortLoop,
} from "@automovie/interface";

import { constructionPortAddress } from "./constructionPortAddress";

export function chartConstructionPortCurve(
  loop: IAutoMovieConstructionPortLoop,
  count: number,
): IAutoMovieConstructionPortCurve.IChart {
  if (loop.bend !== undefined)
    throw new Error(
      "A bent port loop has its chart in the sheared host chart; read it unbent there.",
    );
  const turn: number = 2 * Math.PI;
  function clock(k: number): number {
    return (turn * k) / count;
  }
  const [a, b]: [number, number] = [
    loop.semi.stationMetres * 1000,
    loop.semi.phaseRadians,
  ];
  const addresses: [number, number][] = Array.from(
    { length: count },
    (_: unknown, k: number): [number, number] => {
      const share: number = loop.shape?.[k] ?? 1;
      return constructionPortAddress(loop, clock(k), share);
    },
  );
  const inward: [number, number][] = Array.from(
    { length: count },
    (_: unknown, k: number): [number, number] => [
      -a * Math.cos(clock(k)),
      -loop.sense * b * Math.sin(clock(k)),
    ],
  );
  return { addresses, inward };
}
