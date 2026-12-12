import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewPart } from "@automovie/interface";


import { createNaturalSpline } from "../curve-interpolation/createNaturalSpline";
import { create as createViewHermite } from "../curve/engineViewHermite/create";
import { derivative as deriveViewHermite } from "../curve/engineViewHermite/derivative";
import { viewHermiteDerivativeRange } from "./viewHermiteDerivativeRange";

describe("viewHermiteDerivativeRange", () => {
  const epsilon: number = 65536 * Number.EPSILON;
  const end: number = 1 + 0.2;
  // The encoded span 1.2 - 1 is 0.19999999999999996, so unit speed reads 1 / span.
  const speed: number = 1 / (end - 1);
  const cases: readonly IHermiteRangeCase[] = [
    // A constant: derivative 0.
    { from: 0, to: 1, values: [7, 7], first: [0, 0], second: [0, 0], extrema: [0, 0], probes: [[0, 0], [0.5, 0], [1, 0]], sign: "zero" },
    // The line x: derivative 1.
    { from: 0, to: 1, values: [0, 1], first: [1, 1], second: [0, 0], extrema: [1, 1], probes: [[0, 1], [0.5, 1], [1, 1]], sign: "positive" },
    // x + x^3: derivative 1 + 3 x^2, from 1 to 4.
    { from: 0, to: 1, values: [0, 2], first: [1, 4], second: [0, 6], extrema: [1, 4], probes: [[0, 1], [0.5, 7 / 4], [1, 4]], sign: "positive" },
    // The line -x: derivative -1.
    { from: 0, to: 1, values: [0, -1], first: [-1, -1], second: [0, 0], extrema: [-1, -1], probes: [[0, -1], [0.5, -1], [1, -1]], sign: "negative" },
    // Equal ends with unit end speeds: x - 10 x^3 + 15 x^4 - 6 x^5 runs back at 1/2.
    { from: 0, to: 1, values: [1e20, 1e20], first: [1, 1], second: [0, 0], extrema: [-7 / 8, 1], probes: [[0, 1], [0.5, -7 / 8], [1, 1]], sign: "mixed" },
    { from: 1, to: end, values: [0, 1], first: [1, 1], second: [0, 0], extrema: [speed, speed], probes: [[1, speed], [(1 + end) / 2, speed], [end, speed]], sign: "positive" },
  ];

  test("encloses closed-form derivatives and tells positive, negative and mixed speed apart", () => {
    for (const entry of cases) {
      const knots: IAutoMovieViewPart.IKnot[] = [0, 1].map((k: number): IAutoMovieViewPart.IKnot => ({
        station: k === 0 ? entry.from : entry.to,
        value: entry.values[k]!,
        site: "endpoint" + k,
        jet: { first: entry.first[k]!, second: entry.second[k]! },
      }));
      const created = createViewHermite(createNaturalSpline([entry.from, entry.to], [...entry.values]), knots, undefined);
      if (!created.success) assert.fail(readGeometryFailureReason(created));
      const curve = created.value;
      const before: typeof curve = structuredClone(curve);
      for (const [at, expected] of entry.probes)
        assert.ok(Math.abs(deriveViewHermite(curve, at)[0] - expected) <= epsilon * Math.max(1, Math.abs(expected)), `derivative at ${at}`);
      const range = viewHermiteDerivativeRange(curve);
      assert.deepEqual(curve, before);
      if (!range.success) assert.fail(readGeometryFailureReason(range));
      const [lower, upper] = range.value;
      const [minimum, maximum] = entry.extrema;
      assert.ok(lower <= minimum && upper >= maximum, `[${lower}, ${upper}] holds [${minimum}, ${maximum}]`);
      if (entry.sign === "positive") assert.ok(lower > 0);
      if (entry.sign === "negative") assert.ok(upper < 0);
      if (entry.sign === "mixed") assert.ok(lower < 0 && upper > 0);
      if (minimum === maximum) assert.ok(upper - lower <= epsilon * Math.max(1, Math.abs(minimum)));
      if (entry.second[1] === 6) assert.ok(lower > 0.5 && upper < 5, "the cubic keeps a positive margin");
    }
  });
});

/** One span with closed-form derivative observations and the sign of its whole range. */
interface IHermiteRangeCase {
  from: number;
  to: number;
  values: readonly [number, number];
  first: readonly [number, number];
  second: readonly [number, number];
  extrema: readonly [number, number];
  probes: readonly (readonly [number, number])[];
  sign: "zero" | "positive" | "negative" | "mixed";
}
