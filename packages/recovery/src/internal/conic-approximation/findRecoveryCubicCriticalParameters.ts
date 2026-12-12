import { AutoMovieEngineConstruction } from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieCubicCriticalParameters,
} from "@automovie/interface";

/**
 * Finds critical parameters of four planar Bernstein controls on normalized
 * [0, 1].
 */
export function findRecoveryCubicCriticalParameters(
  controls: IAutoMovieCubicCriticalParameters.IControls,
): IAutoMovieCubicCriticalParameters {
  const raw: Readonly<AutoMovieVector2Tuple>[] = [
    difference(controls.firstControl, controls.start),
    difference(controls.secondControl, controls.firstControl),
    difference(controls.end, controls.secondControl),
  ];
  const scale: number = Math.max(
    ...raw.flatMap((p: Readonly<AutoMovieVector2Tuple>): number[] => [
      Math.abs(p[0]),
      Math.abs(p[1]),
    ]),
  );
  if (scale === 0)
    return {
      breaks: [],
      zeroCurvature: [],
      affineCritical: [],
      stationary: [],
      collinear: true,
      diagnostics: [
        "Constant cubic: every parameter is stationary; no isolated critical parameters exist.",
      ],
    };
  const edges: Readonly<AutoMovieVector2Tuple>[] = raw.map(
    (p: Readonly<AutoMovieVector2Tuple>): Readonly<AutoMovieVector2Tuple> => [
      p[0] / scale,
      p[1] / scale,
    ],
  );
  const a: Readonly<AutoMovieVector2Tuple> = [
    edges[2]![0] - 2 * edges[1]![0] + edges[0]![0],
    edges[2]![1] - 2 * edges[1]![1] + edges[0]![1],
  ];
  const b: Readonly<AutoMovieVector2Tuple> = [
    3 * (edges[1]![0] - edges[0]![0]),
    3 * (edges[1]![1] - edges[0]![1]),
  ];
  const c: Readonly<AutoMovieVector2Tuple> = [
    3 * edges[0]![0],
    3 * edges[0]![1],
  ];
  function determinant(
    x: Readonly<AutoMovieVector2Tuple>,
    y: Readonly<AutoMovieVector2Tuple>,
  ): number {
    return x[0] * y[1] - x[1] * y[0];
  }
  const d0: number = 2 * determinant(c, b);
  const e0: number = 6 * determinant(c, a);
  const f: number = 12 * determinant(b, a);
  const collinear: boolean = d0 === 0 && e0 === 0 && f === 0;
  const zeroCurvature: number[] = collinear
    ? []
    : AutoMovieEngineConstruction.rootsViewPolynomial([d0, e0, f / 2]);
  const affineCritical: number[] = collinear
    ? []
    : [
        ...new Set([
          ...AutoMovieEngineConstruction.rootsViewPolynomial([e0, f]),
          ...AutoMovieEngineConstruction.rootsViewPolynomial([
            4 * e0 * e0 - 9 * f * d0,
            -f * e0,
            (-f * f) / 2,
          ]),
        ]),
      ].sort((x: number, y: number): number => x - y);

  // A common velocity root is a regularity event even when D is identically
  // zero or touches zero without changing sign. Both components must agree.
  const vx: number[] = [c[0], 2 * b[0], 3 * a[0]];
  const vy: number[] = [c[1], 2 * b[1], 3 * a[1]];
  const primary: number[] = vx.some((v: number): boolean => v !== 0) ? vx : vy;
  function residual(coefficients: number[], t: number): number {
    return coefficients[0]! + t * (coefficients[1]! + t * coefficients[2]!);
  }
  function allowance(coefficients: number[], t: number): number {
    return (
      64 *
      Number.EPSILON *
      (Math.abs(coefficients[0]!) +
        Math.abs(t * coefficients[1]!) +
        Math.abs(t * t * coefficients[2]!))
    );
  }
  const stationary: number[] = AutoMovieEngineConstruction.rootsViewPolynomial(
    primary,
  ).filter(
    (t: number): boolean =>
      Math.abs(residual(vx, t)) <= allowance(vx, t) &&
      Math.abs(residual(vy, t)) <= allowance(vy, t),
  );
  const diagnostics: string[] = [
    "Critical parameters are binary64 polynomial-root candidates, not certified real-root enclosures; close multiple roots may remain unresolved.",
  ];
  if (collinear)
    diagnostics.push(
      "Curvature numerator is identically zero: regular pieces are collinear and have no isolated curvature roots.",
    );
  if (!collinear && e0 === 0 && f === 0)
    diagnostics.push(
      "Affine curvature is constant on regular intervals; no isolated affine-curvature extrema exist.",
    );
  return {
    breaks: [
      ...new Set([...zeroCurvature, ...affineCritical, ...stationary]),
    ].sort((x: number, y: number): number => x - y),
    zeroCurvature,
    affineCritical,
    stationary,
    collinear,
    diagnostics,
  };
}

/** Subtract neighboring controls in the source frame. */
function difference(
  end: Readonly<AutoMovieVector2Tuple>,
  start: Readonly<AutoMovieVector2Tuple>,
): Readonly<AutoMovieVector2Tuple> {
  return [end[0] - start[0], end[1] - start[1]];
}
