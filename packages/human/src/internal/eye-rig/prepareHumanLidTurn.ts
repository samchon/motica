import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanLidPoint } from "./IHumanLidPoint";

/**
 * Turn the aperture about the globe with both canthi fixed.
 *
 * Lipman and Funkhouser, Möbius Voting for Surface Correspondence (2009),
 * equations 3 and 4, three-point interpolation. Project directions
 * stereographically onto the lateral/vertical plane. In w = (z - a)/(z - b) the canthi a and
 * b are zero and infinity. Multiplication by w(target)/w(source) moves the
 * centre of the fissure by the helpers' common pitch and fixes both ends.
 * Homogeneous coordinates keep the rear pole and both endpoints finite.
 *
 * @param first The negative lateral end of the aperture.
 * @param last The positive lateral end.
 * @param centre Rest elevation above the pupil in radians.
 * @returns The mapping of directions for a common downward pitch in radians.
 */
export function prepareHumanLidTurn(
  first: IHumanLidPoint,
  last: IHumanLidPoint,
  centre: number,
): (pitch: number) => (direction: AutoMovieVector3Tuple) => void {
  function project(p: IHumanLidPoint): [number, number] {
    const [x, y, z]: AutoMovieVector3Tuple = p.rest;
    const d: number = Math.hypot(x, y, z) + x;
    return [z / d, y / d];
  }
  const [a, b]: [number, number] = project(first);
  const [c, d]: [number, number] = project(last);
  const from: number = Math.tan(centre / 2);
  return (pitch: number): ((direction: AutoMovieVector3Tuple) => void) => {
    const to: number = Math.tan((centre - pitch) / 2);
    // k = (i to - A)(i from - B) / ((i to - B)(i from - A)).
    const nr: number = a * c - (to - b) * (from - d);
    const ni: number = -a * (from - d) - c * (to - b);
    const dr: number = a * c - (to - d) * (from - b);
    const di: number = -c * (from - b) - a * (to - d);
    const norm: number = dr * dr + di * di;
    const kr: number = (nr * dr + ni * di) / norm;
    const ki: number = (ni * dr - nr * di) / norm;
    return (direction: AutoMovieVector3Tuple): void => {
      const [x, y, z]: AutoMovieVector3Tuple = direction;
      // Two homogeneous charts for (z + i y)/(1 + x).
      const u: number = x >= 0 ? z : 1 - x;
      const v: number = x >= 0 ? y : 0;
      const r: number = x >= 0 ? 1 + x : z;
      const s: number = x >= 0 ? 0 : -y;
      const ar: number = u - a * r + b * s;
      const ai: number = v - a * s - b * r;
      const br: number = u - c * r + d * s;
      const bi: number = v - c * s - d * r;
      const wr: number = kr * ar - ki * ai;
      const wi: number = kr * ai + ki * ar;
      // Invert w to (B w - A)/(w - 1) and lift to the sphere.
      const p: number = c * wr - d * wi - a * br + b * bi;
      const q: number = c * wi + d * wr - a * bi - b * br;
      const h: number = wr - br;
      const j: number = wi - bi;
      const num: number = p * p + q * q;
      const den: number = h * h + j * j;
      const total: number = num + den;
      direction[0] = (den - num) / total;
      direction[1] = 2 * (q * h - p * j) / total;
      direction[2] = 2 * (p * h + q * j) / total;
    };
  };
}
