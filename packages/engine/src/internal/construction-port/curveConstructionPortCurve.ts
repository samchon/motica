import type {
  IAutoMovieConstructionPortCurve,
  IAutoMovieConstructionPortField,
  IAutoMovieConstructionPortLoop,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineSolidCycle } from "../../geometry/AutoMovieEngineSolidCycle";
import type { ICurveConstructionPortCurveAtResult } from "./ICurveConstructionPortCurveAtResult";
import type { ICurveConstructionPortCurveColumns } from "./ICurveConstructionPortCurveColumns";
import type { ICurveConstructionPortCurveDirectionResult } from "./ICurveConstructionPortCurveDirectionResult";
import { chartConstructionPortCurve } from "./chartConstructionPortCurve";
import { constantConstructionPortField } from "./constantConstructionPortField";
import { periodicConstructionPortField } from "./periodicConstructionPortField";

export function curveConstructionPortCurve(
  loop: IAutoMovieConstructionPortLoop,
  count: number,
  period: number | undefined,
): IAutoMovieResult<IAutoMovieConstructionPortCurve.ICurve> {
  if (loop.bend !== undefined)
    return {
      success: false,
      reason:
        "a bent loop is read unbent on its sheared host chart, which only a port prepares",
    };
  const columns: ICurveConstructionPortCurveColumns = chartConstructionPortCurve(
    loop,
    count,
  );
  const share: IAutoMovieConstructionPortField.IField =
    loop.shape === undefined
      ? constantConstructionPortField(1)
      : periodicConstructionPortField(loop.shape);
  if (share.bounds[0] <= 0)
    return {
      success: false,
      reason:
        "the port curve's share between columns is not positive everywhere",
    };
  const y0: number = loop.centre.station * 1000;
  const p0: number = loop.centre.phase;
  const a: number = loop.semi.stationMetres * 1000;
  const b: number = loop.semi.phaseRadians;
  const s: number = loop.sense;
  const turn: number = 2 * Math.PI;

  /** Normalize a chart point, its phase on the branch nearest the centre. */
  function normal(u: number, v: number): [number, number] {
    return [
      (u - y0) / a,
      (AutoMovieEngineSolidCycle.shift(v, p0, period) - p0) / (s * b),
    ];
  }
  const value: IAutoMovieConstructionPortCurve.ICurve = {
    ...columns,
    reach: [y0 - share.bounds[1] * a, y0 + share.bounds[1] * a],
    semi: a,
    share,
    at: (psi: number): ICurveConstructionPortCurveAtResult => {
      const [r, r1, r2]: [number, number, number] = share.at(psi);
      const cos: number = Math.cos(psi);
      const sin: number = Math.sin(psi);
      return {
        point: [y0 + r * a * cos, p0 + r * s * b * sin],
        first: [a * (r1 * cos - r * sin), s * b * (r1 * sin + r * cos)],
        second: [
          a * (r2 * cos - 2 * r1 * sin - r * cos),
          s * b * (r2 * sin + 2 * r1 * cos - r * sin),
        ],
      };
    },
    direction: (psi: number): ICurveConstructionPortCurveDirectionResult => {
      const cos: number = Math.cos(psi);
      const sin: number = Math.sin(psi);
      return {
        d: [-a * cos, -s * b * sin],
        first: [a * sin, -s * b * cos],
        second: [a * cos, s * b * sin],
      };
    },
    clock: (u: number, v: number): number => {
      const [X, Y]: [number, number] = normal(u, v);
      const psi: number = Math.atan2(Y, X);
      return psi < 0 ? psi + turn : psi;
    },
    inside: (u: number, v: number): boolean => {
      const [X, Y]: [number, number] = normal(u, v);
      const rho: number = Math.hypot(X, Y);
      return rho === 0 || rho < share.at(Math.atan2(Y, X))[0];
    },
  };
  return { success: true, value };
}
