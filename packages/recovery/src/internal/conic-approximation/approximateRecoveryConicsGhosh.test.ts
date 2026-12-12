import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieConicApproximation,
  IAutoMoviePlanarCurveSource,
  IAutoMovieRegisteredConicArc,
} from "@automovie/interface";

import { approximateRecoveryConicsGhosh } from "./approximateRecoveryConicsGhosh";

describe("approximateRecoveryConicsGhosh", (): void => {
  const options: IAutoMovieConicApproximation.IOptions = { toleranceMm: 0.0001, maximumArcs: 128, maximumDepth: 14 };

  test("builds bitangent conics over oriented sources", (): void => {
    for (const direction of [1, -1]) {
      const rx: number = direction === 1 ? 40 : 25;
      const ry: number = direction === 1 ? 20 : 25;
      const ellipse: IAutoMoviePlanarCurveSource = {
        domain: { start: 0, end: Math.PI / 2 },
        breaks: [],
        closed: false,
        evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [rx * Math.cos(t), direction * ry * Math.sin(t)],
        derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => [
          rx * Math.cos(t + (order * Math.PI) / 2),
          direction * ry * Math.sin(t + (order * Math.PI) / 2),
        ],
      };
      const result: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsGhosh(ellipse, options);
      assert.ok(result.success && result.value.coverage === "complete", "ellipse complete");
      assert.equal(result.value.arcs.length, 1, "one bitangent conic");
      assert.equal(result.value.certified, false, "sampled, not certified");
      const arc: IAutoMovieRegisteredConicArc = result.value.arcs[0]!;
      assert.ok(nclose(arc.weight, Math.SQRT1_2, 1e-6), "quarter-conic weight");
      for (let i: number = 0; i <= 97; ++i) {
        // Independent Bernstein evaluation of the saved controls and weight.
        const u: number = i / 97;
        const w: readonly [number, number, number] = [(1 - u) ** 2, 2 * arc.weight * u * (1 - u), u * u];
        const sum: number = w[0] + w[1] + w[2];
        const x: number = (w[0] * arc.controls[0][0] + w[1] * arc.controls[1][0] + w[2] * arc.controls[2][0]) / sum;
        const y: number = (w[0] * arc.controls[0][1] + w[1] * arc.controls[1][1] + w[2] * arc.controls[2][1]) / sum;
        assert.ok(nclose((x / rx) ** 2 + (y / ry) ** 2, 1, 1e-6), "analytic implicit conic");
      }
    }
  });

  test("keeps every arc on one side of a supplied break", (): void => {
    const exponential: IAutoMoviePlanarCurveSource = {
      domain: { start: 0, end: 0.8 },
      breaks: [0.3],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [t, Math.exp(t)],
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => [order === 1 ? 1 : 0, Math.exp(t)],
    };
    const fit: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsGhosh(exponential, options);
    assert.ok(fit.success && fit.value.coverage === "complete", "broken graph complete");
    assert.ok(
      fit.value.arcs.every((arc: IAutoMovieRegisteredConicArc): boolean => !(arc.domain[0] < 0.3 && arc.domain[1] > 0.3)),
      "no arc spans the break",
    );
    assert.deepEqual(exponential.breaks, [0.3], "break list unchanged");
    const unbudgeted: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsGhosh(exponential, { ...options, maximumArcs: 0 });
    assert.ok(!unbudgeted.success, "zero arc budget refused");
    assert.equal(unbudgeted.value.coverage, "unavailable");
    assert.deepEqual(unbudgeted.value.arcs, []);
    assert.equal(unbudgeted.value.maximumSampleErrorMm, null);
    assert.ok(unbudgeted.errors.length > 0, "invalid budget explained");
  });

  test("retains the admitted prefix in a partial fit", (): void => {
    const limits: IAutoMovieConicApproximation.IOptions = { toleranceMm: 1e-5, maximumArcs: 128, maximumDepth: 20 };
    const line: IAutoMoviePlanarCurveSource = {
      domain: { start: 0, end: 2 },
      breaks: [],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [t, 2 * t + 3],
      derivative: (_t: number, order: 1 | 2 | 3 | 4 | 5): Readonly<AutoMovieVector2Tuple> => (order === 1 ? [1, 2] : [0, 0]),
    };
    // A unit-speed segment on [0, 1] that halts at x = 1 for the rest of [0, 2].
    const halt: IAutoMoviePlanarCurveSource = {
      domain: { start: 0, end: 2 },
      breaks: [1],
      closed: false,
      evaluate: (t: number): Readonly<AutoMovieVector2Tuple> => [Math.min(t, 1), 0],
      derivative: (t: number, order: 1 | 2 | 3 | 4 | 5, side?: "left" | "right"): Readonly<AutoMovieVector2Tuple> =>
        order === 1 && (t < 1 || (t === 1 && side === "left")) ? [1, 0] : [0, 0],
    };
    const complete: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsGhosh(line, limits);
    const partial: IAutoMovieConicApproximation.IResult = approximateRecoveryConicsGhosh(halt, { ...limits, maximumArcs: 2, maximumDepth: 1 });
    assert.ok(complete.success && complete.value.coverage === "complete", "complete line");
    assert.ok(partial.success && partial.value.coverage === "partial", "partial halt");
    assert.equal(partial.value.maximumSampleErrorMm, partial.value.arcs[0]?.maximumSampleErrorMm);
    assert.ok(
      complete.value.arcs.length === 1 && nclose(complete.value.arcs[0]!.domain[0], 0) && nclose(complete.value.arcs[0]!.domain[1], 2),
      "complete line retains the full domain",
    );
    assert.ok(
      partial.value.arcs.length === 1 && nclose(partial.value.arcs[0]!.domain[0], 0) && nclose(partial.value.arcs[0]!.domain[1], 1),
      "partial fit retains only the moving interval",
    );
  });
});
