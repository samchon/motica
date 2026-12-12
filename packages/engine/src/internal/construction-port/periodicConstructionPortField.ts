import type { IAutoMovieConstructionPortField } from "@automovie/interface";

import { AutoMovieEngineSplineCurve } from "../../geometry/AutoMovieEngineSplineCurve";

export function periodicConstructionPortField(
  values: readonly number[],
): IAutoMovieConstructionPortField.IField {
  const m: number = values.length;
  const controls: number[] = AutoMovieEngineSplineCurve.interpolate(
    values.map((x: number): [number, number] => [x, 0]),
  );
  const own: number[] = controls.slice(0, m);
  const scale: number = m / (2 * Math.PI);
  let minimum: number = Infinity;
  let maximum: number = -Infinity;
  let low: number = Infinity;
  let high: number = -Infinity;
  for (let i: number = 0; i < m; ++i) {
    const value = own[i]!;
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
    const [c0, c1, c2, c3]: number[] = [-1, 0, 1, 2].map(
      (o: number): number => own[(((i + o) % m) + m) % m]!,
    );

    // The span's derivative in its parameter f, C + B f + A f^2, from the cubic weights' derivatives (`AutoMovieEngineSplineCurve.jet`).
    const C: number = (c2! - c0!) / 2;
    const B: number = c0! - 2 * c1! + c2!;
    const A: number = (-c0! + 3 * c1! - 3 * c2! + c3!) / 2;
    function q(f: number): number {
      return C + f * (B + f * A);
    }
    const candidates: number[] = [q(0), q(1)];
    if (A !== 0 && -B / (2 * A) > 0 && -B / (2 * A) < 1)
      candidates.push(q(-B / (2 * A)));
    low = Math.min(low, ...candidates);
    high = Math.max(high, ...candidates);
  }
  return {
    at: (psi: number): [number, number, number] => {
      const j: [number, number, number, number, number, number] =
        AutoMovieEngineSplineCurve.jet(controls, m, psi);
      return [j[0], j[2], j[4]];
    },
    bounds: [minimum, maximum],
    slopes: [low * scale, high * scale],
    range: (from: number, to: number): [number, number] => {
      // Span j holds the clocks [j, j + 1) 2 pi / m and combines the controls j - 1 to j + 2 convexly.
      const first: number = Math.floor(Math.min(from, to) * scale);
      const last: number = Math.floor(Math.max(from, to) * scale);
      if (last - first >= m - 1) return [minimum, maximum];
      let least: number = Infinity;
      let most: number = -Infinity;
      for (let j: number = first - 1; j <= last + 2; ++j) {
        const control: number = own[((j % m) + m) % m]!;
        least = Math.min(least, control);
        most = Math.max(most, control);
      }
      return [least, most];
    },
  };
}
