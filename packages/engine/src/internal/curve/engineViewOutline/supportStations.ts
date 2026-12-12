import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieViewOutline,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { rootsViewSinPolynomial } from "../../exact-polynomials/rootsViewSinPolynomial";
import { rootsViewPolynomial } from "../../exact-polynomials/rootsViewPolynomial";
import { at as atViewParameter } from "../engineViewParameter/at";
import { station as stationViewParameter } from "../engineViewParameter/station";

/**
 * Candidate support stations of `slope + valueScale * value` on a subdomain.
 */
export function supportStations(
  outline: IAutoMovieViewOutline.IOutline,
  slope: number,
  valueScale: number,
  domain: readonly [number, number],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  if (
    domain.length !== 2 ||
    domain[0] >= domain[1] ||
    domain[0] < outline.domain[0] ||
    domain[1] > outline.domain[1]
  )
    return refuseGeometry("surface", "affine source support needs coefficients and an increasing closed domain within its source knots");
  const { xs, ys, curvatures }: IAutoMovieViewOutline.IOutline["spline"] =
    outline.spline;
  const result: number[] = [
    domain[0],
    ...outline.knots
      .map(
        (k: IAutoMovieViewOutline.IOutline["knots"][number]): number =>
          k.station,
      )
      .filter((s: number): boolean => s > domain[0] && s < domain[1]),
    domain[1],
  ];
  const start: number = atViewParameter(outline.parameter, domain[0]);
  const end: number = atViewParameter(outline.parameter, domain[1]);
  for (let i: number = 0; i + 1 < xs.length; i++) {
    const x0: number = xs[i]!;
    const h: number = xs[i + 1]! - x0;
    if (x0 >= end || xs[i + 1]! <= start) continue;
    const interval: [number, number] = [
      Math.max(0, (start - x0) / h),
      Math.min(1, (end - x0) / h),
    ];
    const c: readonly number[] | undefined = outline.hermite?.coefficients[i];
    const polynomial: number[] =
      c === undefined
        ? [
            (ys[i + 1]! - ys[i]!) / h -
              (h * (2 * curvatures[i]! + curvatures[i + 1]!)) / 6,
            h * curvatures[i]!,
            (h * (curvatures[i + 1]! - curvatures[i]!)) / 2,
          ].map((value: number): number => valueScale * value)
        : c.map(
            (value: number, k: number): number =>
              (valueScale * (k + 1) * value) / h,
          );
    const p: IAutoMovieViewOutline.IOutline["parameter"] = outline.parameter;
    if (p === undefined) polynomial[0] = polynomial[0]! + slope;
    else if (p.type === "root") {
      const factor: number = (p.end === "bottom" ? 2 : -2) * slope;
      polynomial[0] = polynomial[0]! + factor * x0;
      polynomial[1] = polynomial[1]! + factor * h;
    }
    let roots: number[];
    if (p?.type === "angle") {
      const found: IAutoMovieResult<
        number[],
        IAutoMovieGeometryError,
        null
      > = rootsViewSinPolynomial(
        polynomial,
        x0,
        h,
        (slope * (p.top - p.bottom)) / 2,
        interval,
      );
      if (!found.success)
        return mapGeometryFailureReason(found, (reason) => `affine source support interval ${i}: ${reason}`);
      roots = found.value;
    } else
      roots = rootsViewPolynomial(polynomial).filter(
        (t: number): boolean => t > interval[0] && t < interval[1],
      );
    for (const t of roots) {
      const station: number = stationViewParameter(p, x0 + h * t);
      if (station > domain[0] && station < domain[1]) result.push(station);
    }
  }
  return {
    success: true,
    value: [...new Set(result)].sort((a: number, b: number): number => a - b),
  };
}
