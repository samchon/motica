import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMoviePolylineFit,
  IAutoMoviePolylineFitInput,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";

import { fitRecoveryBezierPolyline } from "./fitRecoveryBezierPolyline";

describe("fitRecoveryBezierPolyline", (): void => {
  function path(
    pointsMm: AutoMovieVector3Tuple[],
    patch: Partial<IAutoMoviePolylineFitInput> = {},
  ): IAutoMoviePolylineFitInput {
    return {
      name: "path",
      pointsMm,
      closed: false,
      corners: [],
      toleranceMm: 0.1,
      maxSpans: 1,
      parameterization: "chord",
      ...patch,
    };
  }

  /** Every span the observer is told about, as [span, first, last]. */
  function observed(
    input: IAutoMoviePolylineFitInput,
  ): { fit: IAutoMoviePolylineFit; spans: [number, number, number][] } {
    const spans: [number, number, number][] = [];
    const fit: IAutoMoviePolylineFit = requireRecoveryValue(fitRecoveryBezierPolyline(
      input,
      (span: number, first: number, last: number): void => {
        spans.push([span, first, last]);
      },
    ));
    return { fit, spans };
  }

  function quarterCircle(samples: number): AutoMovieVector3Tuple[] {
    return Array.from({ length: samples }, (_, i: number): AutoMovieVector3Tuple => {
      const angle: number = (Math.PI / 2) * (i / (samples - 1));
      return [10 * Math.cos(angle), 10 * Math.sin(angle), 0];
    });
  }

  test("fits a straight three-millimetre path in one span with thirds as handles", (): void => {
    const fit: IAutoMoviePolylineFit = requireRecoveryValue(fitRecoveryBezierPolyline(
      path([
        [0, 0, 0],
        [3, 0, 0],
      ]),
    ));
    // Two points leave the handle equations singular, so each handle is a third of the chord.
    assert.deepEqual(fit.curve.spans, [
      [
        [0, 0, 0],
        [1, 0, 0],
        [2, 0, 0],
        [3, 0, 0],
      ],
    ]);
    assert.deepEqual(fit.curve.phaseIntervals, [3]);
    assert.equal(fit.handleFallbacks, 1);
    assert.equal(fit.toleranceMet, true);
    assert.equal(fit.observationsPerSpan, 2);
  });

  test("refuses invalid options and observations before reporting correspondence", (): void => {
    const line: AutoMovieVector3Tuple[] = [
      [0, 0, 0],
      [3, 0, 0],
    ];
    const refusals: readonly [IAutoMoviePolylineFitInput, RegExp][] = [
      [path(line, { toleranceMm: 0 }), /positive tolerance/u],
      [path(line, { maxSpans: 0 }), /span budget of at least one/u],
      [path(line, { corners: [2] }), /Corner index does not address an observation/u],
      [path(line, { corners: [-1] }), /Corner index does not address an observation/u],
      [path([[0, 0, 0]]), /ordered physical observations/u],
      [path(line, { closed: true }), /ordered physical observations/u],
      [path([[0, 0, 0], [0, 0, 0]]), /Adjacent observations collapse/u],
    ];
    for (const [input, diagnostic] of refusals) {
      let observations: number = 0;
      const result = fitRecoveryBezierPolyline(input, (): void => {
        observations++;
      });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.match(result.errors[0]!.reason, diagnostic);
      assert.equal(observations, 0);
    }
  });

  test("splits at a declared corner and keeps each straight leg straight", (): void => {
    const { fit, spans } = observed(
      path(
        [
          [0, 0, 0],
          [1, 0, 0],
          [2, 0, 0],
          [2, 1, 0],
          [2, 2, 0],
        ],
        { corners: [2], maxSpans: 2 },
      ),
    );
    assert.deepEqual(spans, [
      [0, 0, 2],
      [1, 2, 4],
    ]);
    assert.deepEqual(fit.curve.phaseIntervals, [2, 2]);
    for (const span of fit.curve.spans)
      for (const control of span) assert.equal(control[2], 0);
    assert.ok(fit.curve.spans[0]!.every((control) => control[1] === 0));
    assert.ok(fit.curve.spans[1]!.every((control) => control[0] === 2));
    assert.equal(fit.toleranceMet, true);
  });

  test("splits a closed path at half its length when no corner is declared", (): void => {
    const square: AutoMovieVector3Tuple[] = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ];
    const { fit, spans } = observed(path(square, { closed: true, maxSpans: 8 }));
    assert.equal(fit.curve.closed, true);
    assert.equal(spans[0]![1], 0);
    assert.equal(spans.at(-1)![2], 4);
    // The first knot after the start lies at half the 4 mm perimeter.
    assert.ok(spans.some(([, first]) => first === 2));
    const length: number = fit.curve.phaseIntervals.reduce((sum, width) => sum + width, 0);
    assert.ok(Math.abs(length - 4) <= 1e-12);
  });

  test("subdivides a curved path within the span budget and covers every observation", (): void => {
    const points: AutoMovieVector3Tuple[] = quarterCircle(9);
    const { fit, spans } = observed(path(points, { toleranceMm: 0.001, maxSpans: 8 }));
    assert.ok(spans.length > 1 && spans.length <= 8);
    assert.equal(spans[0]![1], 0);
    assert.equal(spans.at(-1)![2], points.length - 1);
    for (let i: number = 1; i < spans.length; i++) assert.equal(spans[i]![1], spans[i - 1]![2]);
    assert.deepEqual(
      spans.map(([span]) => span),
      spans.map((_, index: number) => index),
    );
    assert.equal(fit.curve.spans.length, spans.length);
  });

  test("refuses a curved path that needs more spans than the budget", (): void => {
    const result = fitRecoveryBezierPolyline(path(quarterCircle(9), { toleranceMm: 0.001, maxSpans: 1 }));
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.match(result.errors[0]!.reason, /Fitted span budget exhausted/u);
  });

  test("preserves only the fitted prefix when a later corner span spends the budget", (): void => {
    const points: AutoMovieVector3Tuple[] = [[5, 0, 0], ...quarterCircle(9)];
    const result = fitRecoveryBezierPolyline(path(points, { corners: [1], toleranceMm: 0.001, maxSpans: 2 }));
    assert.ok(!result.success && result.value !== null);
    assert.equal(result.errors[0]?.path, "$input.maxSpans");
    assert.equal(result.value.curve.closed, false);
    assert.equal(result.value.toleranceMet, false);
    assert.equal(result.value.curve.spans.length, 1);
    assert.deepEqual(result.value.curve.spans[0]?.[3], points[1]);
  });

  test("parameterizes by centripetal distance when asked", (): void => {
    const points: AutoMovieVector3Tuple[] = [
      [0, 0, 0],
      [1, 0, 0],
      [5, 0, 0],
    ];
    const parameters: number[][] = [];
    requireRecoveryValue(fitRecoveryBezierPolyline(
      path(points, { parameterization: "centripetal", toleranceMm: 10 }),
      (_span: number, _first: number, _last: number, u: readonly number[]): void => {
        parameters.push([...u]);
      },
    ));
    // Square roots of the 1 mm and 4 mm chords: 1 / (1 + 2); the loose tolerance admits the first fit.
    assert.ok(Math.abs(parameters[0]![1]! - 1 / 3) <= 1e-12);
    assert.equal(parameters[0]![0], 0);
    assert.equal(parameters[0]![2], 1);
  });
});
