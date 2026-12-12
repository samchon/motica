import { refuseRootSearch } from "../refuseRootSearch";
import type { IFoldedRootSearch } from "./IFoldedRootSearch";

/**
 * Run the Illinois search of `bracketedRootSearch`, threading a carried value
 * through every reading.
 *
 * Throws for a nonpositive tolerance or for read ends of one sign.
 */
export function foldRootSearch<Carried>(
  f: (
    x: number,
    carried: Carried,
  ) => readonly [value: number | null, carried: Carried],
  initial: Carried,
  low: number,
  high: number,
  tolerance: number,
  limit: number,
): IFoldedRootSearch<Carried> {
  if (tolerance <= 0)
    throw new Error("A bracketed root needs a positive tolerance");
  let a: number = low;
  let b: number = high;
  const [ra, first]: readonly [number | null, Carried] = f(a, initial);
  if (ra === null)
    return {
      search: refuseRootSearch({ type: "evaluation", at: a }, a),
      carried: first,
    };
  const [rb, second]: readonly [number | null, Carried] = f(b, first);
  if (rb === null)
    return {
      search: refuseRootSearch({ type: "evaluation", at: b }, b),
      carried: second,
    };
  let carried: Carried = second;
  let fa: number = ra;
  let fb: number = rb;
  if (fa === 0) return { search: { success: true, value: a }, carried };
  if (fb === 0) return { search: { success: true, value: b }, carried };
  if (fa > 0 === fb > 0)
    throw new Error("A bracketed root needs opposite signs at its ends");
  let x: number = b;
  let kept: -1 | 0 | 1 = 0;
  let probed: boolean = false;
  for (let k: number = 0; k < limit && Math.abs(b - a) > tolerance; k++) {
    const chord: number = (a * fb - b * fa) / (fb - fa);
    const lower: number = Math.min(a, b);
    const upper: number = Math.max(a, b);
    const inward: number = chord === lower
      ? lower + tolerance / 2
      : chord === upper
        ? upper - tolerance / 2
        : NaN;
    const nextX: number =
      lower < chord && chord < upper
        ? chord
        : !probed && lower < inward && inward < upper
          ? inward
          : lower / 2 + upper / 2;
    if (!(lower < nextX && nextX < upper)) break;
    probed ||= nextX === inward;
    x = nextX;
    const [fx, next]: readonly [number | null, Carried] = f(x, carried);
    carried = next;
    if (fx === null)
      return { search: refuseRootSearch({ type: "evaluation", at: x }, x), carried };
    if (fx === 0) return { search: { success: true, value: x }, carried };
    if (fx > 0 === fb > 0) {
      b = x;
      fb = fx;
      if (kept === -1) fa /= 2;
      kept = -1;
    } else {
      a = x;
      fa = fx;
      if (kept === 1) fb /= 2;
      kept = 1;
    }
  }
  return {
    search:
      Math.abs(b - a) <= tolerance
        ? { success: true, value: x }
        : refuseRootSearch({
            type: "limit",
            at: x,
            low: Math.min(a, b),
            high: Math.max(a, b),
          }),
    carried,
  };
}
