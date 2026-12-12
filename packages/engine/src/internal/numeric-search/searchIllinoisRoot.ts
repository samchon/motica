import type { IAutoMovieRootSearch } from "@automovie/interface";
import { refuseRootSearch } from "./refuseRootSearch";

/**
 * Search a bracket for a root by the Illinois rule, stopping at the first
 * reading within the residual tolerance.
 *
 * Regula falsi that halves the stored value of the end kept twice in a row
 * (Dowell and Jarratt, A modified regula falsi method for computing the root
 * of an equation, BIT 11, 1971). The search stops at the first argument whose
 * reading is null.
 */
export function searchIllinoisRoot(
  f: (x: number) => number | null,
  a: number,
  b: number,
  tolerance: number,
  iterations: number,
): IAutoMovieRootSearch {
  let x0: number = a;
  let x1: number = b;
  const r0: number | null = f(x0);
  if (r0 === null) return refuseRootSearch({ type: "evaluation", at: x0 }, x0);
  const r1: number | null = f(x1);
  if (r1 === null) return refuseRootSearch({ type: "evaluation", at: x1 }, x1);
  let f0: number = r0;
  let f1: number = r1;
  if (f0 === 0) return { success: true, value: x0 };
  if (f1 === 0) return { success: true, value: x1 };
  // A product that underflows to zero brackets no sign change either.
  if (f0 * f1 >= 0) return refuseRootSearch({ type: "bracket" }, { a, b, fa: f0, fb: f1 });
  let side: number = 0;
  let x: number = x0;
  for (let i: number = 0; i < iterations; i++) {
    x = (x0 * f1 - x1 * f0) / (f1 - f0);
    const fx: number | null = f(x);
    if (fx === null) return refuseRootSearch({ type: "evaluation", at: x }, x);
    if (Math.abs(fx) <= tolerance) return { success: true, value: x };
    if (fx * f1 < 0) {
      // The root lies between x and x1: x0's end is replaced, and x1's end
      // is kept as the new x0. Keeping it again next step is its second
      // time in a row, so the step records x0 as kept.
      x0 = x1;
      f0 = f1;
      x1 = x;
      f1 = fx;
      side = -1;
    } else {
      // x1's end is replaced while x0 stays: halve x0's value after the
      // second time it stays, the Illinois step.
      x1 = x;
      f1 = fx;
      if (side === -1) f0 /= 2;
      side = -1;
    }
  }
  return { success: true, value: x };
}
