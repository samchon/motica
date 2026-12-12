import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { BOW_STRING } from "./BOW_STRING";

/**
 * Each limb's turn against the string's travel: the table a bow's `upperLimb`
 * and `lowerLimb` follow, and what `AutoMovieArchetypeBow.limbs` gives.
 *
 * @param half The positive limb-tip height from the grip, half the length nock
 *   to nock, metres.
 * @param brace The positive braced-string distance behind the grip, metres.
 * @param travel Nonnegative full string travel, metres, admitting the fixed
 *   limb/string triangle.
 * @param pivot The hinge's height above the grip, metres: zero for a stave
 *   bending through the hand, positive for a limb hinged at its riser's end
 *   (fadeout), shortening the working limb. Below `half`.
 * @returns Rows of string travel, metres, and limb turn, degrees, from brace to
 *   full draw; a zero stroke has just the neutral row.
 * @throws {IAutoMovieArchetypeError} For invalid or impossible geometry,
 *   unrepresentable intermediate geometry or insufficient binary64 travel
 *   resolution.
 */
export function bowLimbs(
  half: number,
  brace: number,
  travel: number,
  pivot: number = 0,
): [number, number][] {
  for (const [axis, value] of [
    ["half", half],
    ["brace", brace],
  ] as const)
    if (value <= 0)
      refuse(
        axis,
        value,
        "a bow's limb and brace dimensions need positive lengths",
      );
  if (travel < 0)
    refuse("travel", travel, "a string draw needs nonnegative travel");
  if (pivot < 0 || pivot >= half)
    refuse(
      "pivot",
      pivot,
      "a limb's hinge sits between the grip and halfway to its tip",
    );
  const reach: number = Math.hypot(half - pivot, brace);
  const nock: number = brace + travel;
  if (reach === Infinity || nock === Infinity)
    refuse(
      "geometry",
      travel,
      "the limb reach or drawn nock lies outside the coordinate range",
    );
  if (travel > 0 && nock <= brace)
    refuse(
      "geometry",
      travel,
      "the positive draw is below the drawn nock's representable resolution",
    );
  if (nock - reach > half)
    throw createArchetypeError({
      kind: "parameter",
      archetype: "bow",
      axis: "travel",
      value: travel,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: reach - brace + half,
        unit: "m",
      },
      reason:
        "the drawn nock must form a triangle with the fixed limb and string half",
      fix: "keep the travel nonnegative and within the limb/string triangle",
    });
  if (travel === 0) return [[0, 0]];
  const alpha: number = Math.atan2(brace, half - pivot);
  // A fadeout-hinged limb turns about its pivot: its tip solves
  // A cos θ + B sin θ = C in closed form, the branch continuous from rest.
  let epsilon: 1 | -1 | null = null;
  function turn(x: number): number {
    const n: number = brace + x;
    if (pivot === 0) {
      const ratio: number = (n / reach + (brace / n) * (brace / reach)) / 2;
      const result: number =
        (Math.asin(ratio) - alpha) / AutoMovieArchetypeUnits.DEGREE;
      if (Math.abs(ratio) > 1)
        refuse("geometry", x, "the limb's turn has no real inverse-sine value");
      return result;
    }
    const a: number = 2 * pivot * reach;
    const b: number = -2 * n * reach;
    const c: number =
      half * half - pivot * pivot - reach * reach - n * n;
    const hypotenuse: number = Math.hypot(a, b);
    const ratio: number = c / hypotenuse;
    if (Math.abs(ratio) > 1)
      refuse("geometry", x, "the limb's turn has no real inverse-sine value");
    const delta: number = Math.atan2(b, a);
    const omega: number = Math.acos(Math.min(1, Math.max(-1, ratio)));
    if (epsilon === null)
      epsilon =
        Math.abs(delta + omega - alpha) <= Math.abs(delta - omega - alpha)
          ? 1
          : -1;
    return (
      (delta + epsilon * omega - alpha) / AutoMovieArchetypeUnits.DEGREE
    );
  }

  // The string's half length read between rows from the linearly read turn.
  function gap(x: number, turned: number): number {
    const phi: number = turned * AutoMovieArchetypeUnits.DEGREE;
    const y: number = pivot + reach * Math.cos(alpha + phi);
    const z: number = reach * Math.sin(alpha + phi);
    const result: number = Math.abs(Math.hypot(y, z - (brace + x)) - half);
    if (result === Infinity)
      refuse("geometry", x, "the sampled string gap is not representable");
    return result;
  }
  const rows: [number, number][] = [[0, 0]];
  function fill(a: number, b: number): void {
    const middle: number = a + (b - a) / 2;
    const ta: number = turn(a);
    const tb: number = turn(b);
    if (gap(middle, (ta + tb) / 2) > BOW_STRING) {
      if (middle === a || middle === b)
        refuse(
          "geometry",
          middle,
          "binary64 travel resolution cannot satisfy the string midpoint criterion",
        );
      fill(a, middle);
      fill(middle, b);
    } else rows.push([b, tb]);
  }
  fill(0, travel);
  return rows;

  /**
   * Refuse unsupported geometry before an unrepresentable table or a
   * nonterminating subdivision escapes.
   */
  function refuse(axis: string, value: number, reason: string): never {
    throw createArchetypeError({
      kind: "parameter",
      archetype: "bow",
      axis,
      value,
      reason,
      feasible: null,
      fix: "give positive limb and brace lengths with a representable feasible draw",
    });
  }
}
