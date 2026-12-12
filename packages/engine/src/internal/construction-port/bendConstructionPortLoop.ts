import type {
  IAutoMovieConstructionPortLoop,
  IAutoMovieNaturalCubicSpline,
} from "@automovie/interface";

import { createNaturalSpline } from "../curve-interpolation/createNaturalSpline";
import { readNaturalSpline } from "../curve-interpolation/readNaturalSpline";

/**
 * Read a port loop's bend (`IAutoMovieConstructionPortLoop.bend`): the station
 * offset of its centre line in millimetres, with its first two derivatives per
 * radian of host phase, at a phase already on the branch nearest the loop's
 * centre. The natural cubic spline runs through the offsets at uniform shares
 * of the phase semi-axis from -1 to +1 and continues past them as its straight
 * end tangents. A straight loop reads zero.
 */
export function bendConstructionPortLoop(
  loop: IAutoMovieConstructionPortLoop,
): (phase: number) => [number, number, number] {
  const bend: number[] | undefined = loop.bend;
  if (bend === undefined) return (): [number, number, number] => [0, 0, 0];
  const n: number = bend.length;
  const spline: IAutoMovieNaturalCubicSpline = createNaturalSpline(
    Array.from({ length: n }, (_: unknown, k: number): number =>
      k === n - 1 ? 1 : -1 + (2 * k) / (n - 1),
    ),
    bend.map((metres: number): number => metres * 1000),
  );
  const scale: number = loop.sense * loop.semi.phaseRadians;
  return (phase: number): [number, number, number] => {
    const [c, c1, c2]: [number, number, number] = readNaturalSpline(
      spline,
      (phase - loop.centre.phase) / scale,
    );
    return [c, c1 / scale, c2 / (scale * scale)];
  };
}
