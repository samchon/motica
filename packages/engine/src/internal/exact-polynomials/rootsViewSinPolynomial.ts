import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { rootsViewPolynomial } from "./rootsViewPolynomial";

/**
 * Zero candidates of `P(t) + amplitude sin(offset + span t)` inside a closed
 * subinterval of [0, 1], each derivative's roots cutting the brackets of the
 * one before.
 */
export function rootsViewSinPolynomial(
  coefficients: readonly number[],
  offset: number,
  span: number,
  amplitude: number,
  interval: readonly [number, number] = [0, 1],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  if (
    coefficients.length < 1 ||
    coefficients.length > 5 ||
    span <= 0 ||
    offset < 0 ||
    offset + span > Math.PI ||
    interval[0] < 0 ||
    interval[0] >= interval[1] ||
    interval[1] > 1
  )
    return refuseGeometry("surface", "affine source root needs degree-four terms and an increasing angular subinterval inside [0,pi]");
  if (amplitude === 0)
    return {
      success: true,
      value: rootsViewPolynomial(coefficients).filter(
        (root: number): boolean => root > interval[0] && root < interval[1],
      ),
    };
  const magnitude: number = Math.max(
    Math.abs(amplitude),
    ...coefficients.map(Math.abs),
  );
  const polynomial: number[] = coefficients.map(
    (value: number): number => value / magnitude,
  );
  const sine: number = amplitude / magnitude;
  if (
    sine === 0 ||
    polynomial.some(
      (value: number, i: number): boolean =>
        value === 0 && coefficients[i] !== 0,
    )
  )
    return refuseGeometry("surface", "affine source derivative terms cannot share a representable normalized scale");
  while (polynomial.length > 1 && polynomial.at(-1) === 0) polynomial.pop();
  const rows: number[][] = [polynomial];
  const amplitudes: number[] = [sine];
  for (let order: number = 1; order <= polynomial.length; order++) {
    rows.push(
      rows[order - 1]!.slice(1).map(
        (value: number, i: number): number => (i + 1) * value,
      ),
    );
    amplitudes.push(amplitudes[order - 1]! * span);
    if (amplitudes[order] === 0)
      return refuseGeometry("surface", "affine source trigonometric derivatives are not finitely representable");
  }
  function value(order: number, t: number): number {
    let result: number = 0;
    const row: readonly number[] = rows[order]!;
    for (let i: number = row.length - 1; i >= 0; i--)
      result = result * t + row[i]!;
    const angle: number = offset + span * t;
    const wave: number = order % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
    return result + (order % 4 < 2 ? 1 : -1) * amplitudes[order]! * wave;
  }
  function roots(order: number): number[] {
    if (order === polynomial.length) {
      const angle: number = order % 2 === 0 ? 0 : Math.PI / 2;
      const root: number = (angle - offset) / span;
      return root > interval[0] && root < interval[1] ? [root] : [];
    }
    const cuts: number[] = [interval[0], ...roots(order + 1), interval[1]];
    const tolerance: number =
      64 *
      Number.EPSILON *
      (rows[order]!.reduce(
        (sum: number, coefficient: number): number =>
          sum + Math.abs(coefficient),
        0,
      ) +
        Math.abs(amplitudes[order]!));
    const found: number[] = cuts.filter(
      (t: number): boolean =>
        t > interval[0] &&
        t < interval[1] &&
        Math.abs(value(order, t)) <= tolerance,
    );
    for (let i: number = 0; i + 1 < cuts.length; i++) {
      let lo: number = cuts[i]!;
      let hi: number = cuts[i + 1]!;
      const sign: number = Math.sign(value(order, lo));
      const lastSign: number = Math.sign(value(order, hi));
      if (sign === 0 || lastSign === 0 || sign === lastSign) continue;
      for (let step: number = 0; step < 64; step++) {
        const middle: number = lo + (hi - lo) / 2;
        if (middle === lo || middle === hi) break;
        const at: number = value(order, middle);
        if (at === 0) {
          lo = middle;
          hi = middle;
          break;
        }
        if (Math.sign(at) === sign) lo = middle;
        else hi = middle;
      }
      const root: number = lo + (hi - lo) / 2;
      if (root > interval[0] && root < interval[1]) found.push(root);
    }
    return [...new Set(found)].sort((a: number, b: number): number => a - b);
  }
  return { success: true, value: roots(0) };
}
