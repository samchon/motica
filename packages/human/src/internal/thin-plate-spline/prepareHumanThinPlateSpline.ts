import { AutoMovieEngineMath } from "@automovie/engine";

import type { IHumanThinPlateSpline } from "./IHumanThinPlateSpline";

/**
 * Prepare the thin-plate spline that carries each source landmark onto its
 * target with minimum bending energy (Bookstein 1989).
 *
 * In three dimensions the spline's kernel is `U(r) = r`, the fundamental
 * solution of the biharmonic equation there. The image of `p` is
 * `a0 + A p + sum_i w_i |p - x_i|`, whose kernel weights `w` and affine part
 * `(a0, A)` solve `[K P; P' 0] [w; a] = [y; 0]` with `K_ij = |x_i - x_j|` and
 * `P_i = (1, x_i)`, one right side per image axis. Landmarks that a single
 * affine map carries leave `w` zero, so identical sets give the identity.
 *
 * The kernel `|r|` has no derivative at a landmark, so the map bends to a
 * point there; `linear`, the affine part alone, is the stretch and turn the
 * whole set shares.
 *
 * @param source The source landmarks, at least four and not coplanar.
 * @param target Their images, in the same order.
 * @returns The spline.
 */
export function prepareHumanThinPlateSpline(
  source: readonly (readonly number[])[],
  target: readonly (readonly number[])[],
): IHumanThinPlateSpline {
  const distance = (a: readonly number[], b: readonly number[]): number =>
    Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
  const n: number = source.length;
  if (n < 4 || target.length !== n)
    throw new Error(
      `A thin-plate spline needs at least four landmark pairs; got ${n} and ${target.length}`,
    );
  const size: number = n + 4;
  const rows: number[][] = Array.from({ length: size }, (): number[] =>
    new Array<number>(size).fill(0),
  );
  for (let i: number = 0; i < n; ++i) {
    for (let j: number = 0; j < n; ++j)
      rows[i]![j] = distance(source[i]!, source[j]!);
    const affine: number[] = [
      1,
      source[i]![0]!,
      source[i]![1]!,
      source[i]![2]!,
    ];
    for (let k: number = 0; k < 4; ++k) {
      rows[i]![n + k] = affine[k]!;
      rows[n + k]![i] = affine[k]!;
    }
  }
  const solve: ((right: readonly number[]) => number[]) | null =
    AutoMovieEngineMath.prepareLinearSystem(rows);
  if (solve === null)
    throw new Error("The thin-plate spline's landmarks are degenerate");
  const solutions: number[][] = [0, 1, 2].map((axis: number): number[] =>
    solve([
      ...target.map((point: readonly number[]): number => point[axis]!),
      0,
      0,
      0,
      0,
    ]),
  );
  return {
    map: (point: readonly number[], out: number[]): number[] => {
      for (let a: number = 0; a < 3; ++a) {
        const s: number[] = solutions[a]!;
        let value: number =
          s[n]! +
          s[n + 1]! * point[0]! +
          s[n + 2]! * point[1]! +
          s[n + 3]! * point[2]!;
        for (let i: number = 0; i < n; ++i)
          value += s[i]! * distance(point, source[i]!);
        out[a] = value;
      }
      return out;
    },
    linear: [0, 1, 2].flatMap((a: number): number[] =>
      [1, 2, 3].map((b: number): number => solutions[a]![n + b]!),
    ),
  };
}
