import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSplitSeam,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { GAUSS_LEGENDRE_8_NODES } from "../numeric-integration/GAUSS_LEGENDRE_8_NODES";
import { GAUSS_LEGENDRE_8_WEIGHTS } from "../numeric-integration/GAUSS_LEGENDRE_8_WEIGHTS";
import type { ICreateConstructionSplitSeamSpanResult } from "./ICreateConstructionSplitSeamSpanResult";
import { endpointBasis } from "./endpointBasis";
import { endpointCorrection } from "./endpointCorrection";

export function createConstructionSplitSeam(
  input: IAutoMovieConstructionSplitSeam.ICreateInput,
  matchCurvature: boolean = false,
): IAutoMovieResult<IAutoMovieConstructionSplitSeam.ISeam, IAutoMovieGeometryError, null> {
  const a = input.host.jet(
    input.station,
    input.seam.startPhaseRad,
  );
  const b = input.host.jet(
    input.station,
    input.seam.endPhaseRad,
  );
  if (!a.success) return a;
  if (!b.success) return b;
  const first: IAutoMovieSolidSurface.IJet = a.value;
  const second: IAutoMovieSolidSurface.IJet = b.value;
  const A: AutoMovieVector3Tuple = first.p;
  const B: AutoMovieVector3Tuple = second.p;
  const chord: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.sub(B, A),
  );
  const axis: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(B, A),
  );
  if (axis === null)
    return refuseGeometry("construction", "the seam's ends coincide");
  // Bound after the refusal, so the hoisted readers below see a present axis.
  const e1: AutoMovieVector3Tuple = axis;
  // The plane's second axis: the declared heading, or the end normal, square to the chord and out of the host.
  const toward: AutoMovieVector3Tuple = input.heading ?? input.normal;
  const square: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(
      toward,
      AutoMovieEngineSolidVector.scale(
        e1,
        AutoMovieEngineSolidVector.dot(toward, e1),
      ),
    ),
  );
  if (square === null)
    return refuseGeometry("construction", input.heading === undefined
          ? "the host end's normal runs along the chord, so no seam plane stands"
          : "the seam's heading runs along the chord, so no seam plane stands");
  const e2: AutoMovieVector3Tuple =
    AutoMovieEngineSolidVector.dot(square, input.normal) < 0
      ? AutoMovieEngineSolidVector.scale(square, -1)
      : square;
  const normal: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    e1,
    e2,
  );

  // Knots in the plane's coordinates: (along e1 from A, along e2), mm. The
  // spline below is parameterized by chord length between knots, so a knot
  // need not advance along the chord: a seam may first run out along the
  // host before it turns across the end. Each knot stays within the
  // chord's span; coincident neighbours are refused with the spans below.
  const points: [number, number][] = [[0, 0]];
  for (const { alongMm: along, depthMm: depth } of input.knots) {
    if (along < 0 || along > chord)
      return refuseGeometry("construction", `the seam's knot (${along}, ${depth}) mm stands beyond the chord's span [0, ${chord}] mm`);
    points.push([along, depth]);
  }
  points.push([chord, 0]);

  // End tangents: the host's tangent plane meets the seam plane along
  // `n_host x n_seam`, oriented along the host's station out of it.
  function tangent(
    j: IAutoMovieSolidSurface.IJet,
    sign: 1 | -1,
  ): [number, number] | null {
    const u: AutoMovieVector3Tuple = [j.u[0]!, j.u[1]!, j.u[2]!];
    const v: AutoMovieVector3Tuple = [j.v[0]!, j.v[1]!, j.v[2]!];
    const along: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(
        AutoMovieEngineSolidVector.cross(u, v),
        normal,
      ),
    );
    // A direction square to the station derivative runs along the end
    // ring: it cannot leave the host.
    if (along === null || Math.abs(AutoMovieEngineSolidVector.dot(along, u)) <= 0) return null;
    const out: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
      along,
      Math.sign(AutoMovieEngineSolidVector.dot(along, u)) * input.into * sign,
    );
    return [
      AutoMovieEngineSolidVector.dot(out, e1),
      AutoMovieEngineSolidVector.dot(out, e2),
    ];
  }
  const start: [number, number] | null = tangent(first, 1);
  const finish: [number, number] | null = tangent(second, -1);
  if (start === null || finish === null)
    return refuseGeometry("construction", "the host's tangent plane at a fork holds no direction of the seam plane leaving its end");

  // The clamped cubic spline on chord-length parameters: interior
  // derivatives from the C2 condition, ends the unit tangents.
  const K: number = points.length;
  const h: number[] = Array.from(
    { length: K - 1 },
    (_: unknown, i: number): number =>
      Math.hypot(
        points[i + 1]![0] - points[i]![0],
        points[i + 1]![1] - points[i]![1],
      ),
  );
  if (!h.every((x: number): boolean => x > 0))
    return refuseGeometry("construction", "two of the seam's knots coincide");
  const D: [number, number][] = [
    start,
    ...Array.from({ length: K - 2 }, (): [number, number] => [0, 0]),
    finish,
  ];
  for (const c of [0, 1] as const) {
    // h_i D_{i-1} + 2 (h_{i-1} + h_i) D_i + h_{i-1} D_{i+1} = 3 (h_i dP_{i-1} / h_{i-1} + h_{i-1} dP_i / h_i), i = 1..K-2.
    const n: number = K - 2;
    if (n === 0) break;
    const lower: number[] = [];
    const diag: number[] = [];
    const upper: number[] = [];
    const rhs: number[] = [];
    for (let i: number = 1; i <= n; ++i) {
      const [hp, hn]: [number, number] = [h[i - 1]!, h[i]!];
      lower.push(hn);
      diag.push(2 * (hp + hn));
      upper.push(hp);
      let r: number =
        3 *
        ((hn * (points[i]![c] - points[i - 1]![c])) / hp +
          (hp * (points[i + 1]![c] - points[i]![c])) / hn);
      if (i === 1) r -= hn * D[0]![c];
      if (i === n) r -= hp * D[K - 1]![c];
      rhs.push(r);
    }
    // Thomas algorithm (the system is strictly diagonally dominant).
    for (let i: number = 1; i < n; ++i) {
      const w: number = lower[i]! / diag[i - 1]!;
      diag[i] = diag[i]! - w * upper[i - 1]!;
      rhs[i] = rhs[i]! - w * rhs[i - 1]!;
    }
    const x: number[] = new Array<number>(n).fill(0);
    x[n - 1] = rhs[n - 1]! / diag[n - 1]!;
    for (let i: number = n - 2; i >= 0; --i)
      x[i] = (rhs[i]! - upper[i]! * x[i + 1]!) / diag[i]!;
    for (let i: number = 0; i < n; ++i) D[i + 1]![c] = x[i]!;
  }

  function acceleration(i: number, x: number, c: 0 | 1): number {
    const H: number = h[i]!;
    return (
      ((12 * x - 6) * points[i]![c]) / (H * H) +
      ((6 * x - 4) * D[i]![c]) / H +
      ((-12 * x + 6) * points[i + 1]![c]) / (H * H) +
      ((6 * x - 2) * D[i + 1]![c]) / H
    );
  }
  const begin: [number, number] | null = matchCurvature
    ? endpointCorrection(first, start, e1, e2, [
        acceleration(0, 0, 0),
        acceleration(0, 0, 1),
      ])
    : [0, 0];
  const end: [number, number] | null = matchCurvature
    ? endpointCorrection(second, finish, e1, e2, [
        acceleration(K - 2, 1, 0),
        acceleration(K - 2, 1, 1),
      ])
    : [0, 0];
  if (begin === null || end === null)
    return refuseGeometry("construction", "the seam plane cannot carry the host's normal curvature at a fork");

  function correction(
    i: number,
    x: number,
    c: 0 | 1,
  ): [number, number, number] {
    if (!matchCurvature || (i !== 0 && i !== K - 2)) return [0, 0, 0];
    const H: number = h[i]!;
    const [a, b]: [number, number] = [
      i === 0 ? begin![c] : 0,
      i === K - 2 ? end![c] : 0,
    ];
    const [p, p1, p2]: [number, number, number] = endpointBasis(x);
    const [q, q1, q2]: [number, number, number] = endpointBasis(1 - x);
    return [H * H * (a * p + b * q), H * (a * p1 - b * q1), a * p2 + b * q2];
  }

  // One corrected span on s in [0, h_i]: value and derivative.
  function span(i: number, s: number): ICreateConstructionSplitSeamSpanResult {
    const H: number = h[i]!;
    const x: number = s / H;
    const [h00, h10, h01, h11]: number[] = [
      2 * x ** 3 - 3 * x ** 2 + 1,
      x ** 3 - 2 * x ** 2 + x,
      -2 * x ** 3 + 3 * x ** 2,
      x ** 3 - x ** 2,
    ];
    const [g00, g10, g01, g11]: number[] = [
      6 * x ** 2 - 6 * x,
      3 * x ** 2 - 4 * x + 1,
      -6 * x ** 2 + 6 * x,
      3 * x ** 2 - 2 * x,
    ];
    const out: (c: 0 | 1) => [number, number] = (
      c: 0 | 1,
    ): [number, number] => {
      const [p, d]: [number, number, number] = correction(i, x, c);
      return [
        h00! * points[i]![c] +
          h10! * H * D[i]![c] +
          h01! * points[i + 1]![c] +
          h11! * H * D[i + 1]![c] +
          p,
        (g00! * points[i]![c]) / H +
          g10! * D[i]![c] +
          (g01! * points[i + 1]![c]) / H +
          g11! * D[i + 1]![c] +
          d,
      ];
    };
    const [px, dx]: [number, number] = out(0);
    const [py, dy]: [number, number] = out(1);
    return { p: [px, py], d: [dx, dy] };
  }
  // Arclength of span i from 0 to s: 8-point Gauss-Legendre on the speed.
  function partial(i: number, s: number): number {
    let total: number = 0;
    for (let q: number = 0; q < GAUSS_LEGENDRE_8_NODES.length; ++q) {
      const d: [number, number] = span(
        i,
        (s * (1 + GAUSS_LEGENDRE_8_NODES[q]!)) / 2,
      ).d;
      total += GAUSS_LEGENDRE_8_WEIGHTS[q]! * Math.hypot(d[0], d[1]);
    }
    return (total * s) / 2;
  }
  const lengths: number[] = h.map((H: number, i: number): number =>
    partial(i, H),
  );
  const length: number = lengths.reduce(
    (x: number, y: number): number => x + y,
    0,
  );
  function world(p: [number, number]): AutoMovieVector3Tuple {
    return AutoMovieEngineSolidVector.add(
      A,
      AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(e1, p[0]),
        AutoMovieEngineSolidVector.scale(e2, p[1]),
      ),
    );
  }
  const value: IAutoMovieConstructionSplitSeam.ISeam = {
    ends: [A, B],
    normal,
    length,
    at: (t: number): IAutoMovieConstructionSplitSeam.IPoint => {
      let target: number = Math.min(1, Math.max(0, t)) * length;
      let i: number = 0;
      while (i < lengths.length - 1 && target > lengths[i]!)
        target -= lengths[i++]!;
      let lo: number = 0;
      let hi: number = h[i]!;
      for (let step: number = 0; step < 52; ++step) {
        const mid: number = (lo + hi) / 2;
        if (partial(i, mid) < target) lo = mid;
        else hi = mid;
      }
      const at: { p: [number, number]; d: [number, number] } = span(
        i,
        (lo + hi) / 2,
      );
      const d: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
        AutoMovieEngineSolidVector.add(AutoMovieEngineSolidVector.scale(e1, at.d[0]), AutoMovieEngineSolidVector.scale(e2, at.d[1])),
      );
      // The curvature vector: the span's second derivative less its part along the tangent, over the squared speed.
      const H: number = h[i]!;
      const x: number = (lo + hi) / 2 / H;
      const dd: [number, number] = [
        acceleration(i, x, 0) + correction(i, x, 0)[2],
        acceleration(i, x, 1) + correction(i, x, 1)[2],
      ];
      const speed: number = at.d[0] * at.d[0] + at.d[1] * at.d[1];
      const turn: number =
        speed > 0 ? (dd[0] * at.d[0] + dd[1] * at.d[1]) / speed : 0;
      const bend: AutoMovieVector3Tuple =
        speed > 0
          ? AutoMovieEngineSolidVector.add(
              AutoMovieEngineSolidVector.scale(e1, (dd[0] - turn * at.d[0]) / speed),
              AutoMovieEngineSolidVector.scale(e2, (dd[1] - turn * at.d[1]) / speed),
            )
          : [0, 0, 0];
      return { point: world(at.p), tangent: d ?? e1, bend };
    },
  };
  return { success: true, value };
}
