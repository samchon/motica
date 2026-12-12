import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieGeometryError, IAutoMovieMeasureCurveLength64 } from "@automovie/interface";

import { AutoMovieEngineCurve } from "../../../geometry/AutoMovieEngineCurve";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { measureCurveLength64 } from "./measureCurveLength64";

function constant(start: number, end: number, speed: AutoMovieVector3Tuple): IAutoMovieMeasureCurveLength64.IPieces[number] {
  return { domain: { start, end }, derivative: () => speed };
}

describe("measureCurveLength64", () => {
  test("integrates a constant speed over its domain", () => {
    // |(3, 4, 0)| = 5 over a width of 2, plus |(0, 0, 1)| over 3.
    const measured = requireGeometryValue(measureCurveLength64([
      constant(0, 2, [3, 4, 0]),
      constant(-1, 2, [0, 0, 1]),
    ], 4));
    assert.ok(Math.abs(measured.lengthMm - 13) < 1e-12);
    assert.ok(measured.differenceMm < 1e-12);
  });

  test("refuses no pieces, a nonincreasing or overflowing domain and bad subdivisions", () => {
    assert.match(readGeometryRefusal(measureCurveLength64([])), /original piece/);
    assert.match(
      readGeometryRefusal(measureCurveLength64([constant(1, 1, [1, 0, 0])])),
      /increasing representable domains/,
    );
    assert.match(
      readGeometryRefusal(measureCurveLength64([constant(-Number.MAX_VALUE, Number.MAX_VALUE, [1, 0, 0])])),
      /increasing representable domains/,
    );
    for (const count of [0, 1.5, NaN])
      assert.match(
        readGeometryRefusal(measureCurveLength64([constant(0, 1, [1, 0, 0])], count)),
        /\[1,1024\]/,
      );
  });

  test("refuses an overflowing derivative", () => {
    assert.match(
      readGeometryRefusal(measureCurveLength64([constant(0, 1, [Number.MAX_VALUE, Number.MAX_VALUE, 0])])),
      /overflow|not representable/,
    );
  });

  test("keeps a refused derivative and stops before later quadrature nodes", () => {
    const refusal = refuseGeometry(
      "measurement",
      "The original derivative is unavailable at this interior station.",
      { path: "neck.derivative" },
    );
    const sampled: number[] = [];
    const piece: IAutoMovieMeasureCurveLength64.ICheckedPiece<IAutoMovieGeometryError> = {
      domain: { start: 0, end: 1 },
      derivative(parameter) {
        sampled.push(parameter);
        return parameter > 0 && parameter < 1
          ? refusal
          : { success: true, value: [3, 4, 0] };
      },
    };
    const result = AutoMovieEngineCurve.measureCurveLength64([piece], 4, true);
    assert.strictEqual(result, refusal);
    assert.deepEqual(sampled.slice(0, 2), [0, 1]);
    assert.equal(sampled.length, 3);
  });

  test("keeps the ordinary quadrature values for admitted original derivatives", () => {
    const piece = constant(0, 2, [3, 4, 0]);
    const expected = AutoMovieEngineCurve.measureCurveLength64([piece], 4);
    const actual = AutoMovieEngineCurve.measureCurveLength64([
      {
        domain: piece.domain,
        derivative: (parameter) => ({ success: true, value: piece.derivative(parameter) }),
      },
    ], 4, true);
    assert.deepEqual(actual, { success: true, value: expected });
  });

  test("retains a derivative warning with a successful measurement", () => {
    const [finding] = refuseGeometry("measurement", "The source reported a warning.", {
      path: "neck.derivative",
    }).errors;
    const warning: IAutoMovieGeometryError = { ...finding!, severity: "warning" };
    const piece: IAutoMovieMeasureCurveLength64.ICheckedPiece<IAutoMovieGeometryError> = {
      domain: { start: 0, end: 2 },
      derivative: (parameter) => parameter === 0
        ? { success: true, value: [3, 4, 0], warnings: [warning] }
        : { success: true, value: [3, 4, 0] },
    };
    const result = measureCurveLength64([piece]);
    const measured = requireGeometryValue(result);
    assert.ok(Math.abs(measured.lengthMm - 10) < 1e-12);
    assert.deepEqual(result.warnings, [warning]);
  });
});
