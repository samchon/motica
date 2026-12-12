import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionOutlineJet,
  IAutoMovieViewHermite,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { create } from "./create";

/** Two knots one unit apart at 0.5, the first carrying `jet`. */
function pair(
  jet: IAutoMovieConstructionOutlineJet | undefined,
  maximum: number,
): IAutoMovieResult<IAutoMovieViewHermite.ICurve, IAutoMovieGeometryError, null> {
  const knots: IAutoMovieViewPart.IKnot[] = [
    { site: "low", station: 0, value: 0.5, jet },
    { site: "high", station: 1, value: 0.5 },
  ];
  return create(
    { xs: [0, 1], ys: [0.5, 0.5], curvatures: [0, 0] },
    knots,
    { minimum: 0, maximum },
  );
}

describe("create", () => {
  test("admits an authored jet whose actual controls stay in range although the quotient bound rounds under one", () => {
    // first = 1.25 + 2^-52 puts the outer control at 0.5 + (2 first) / 5 =
    // 0.5 + (0.5 + 2^-53), a tie that rounds to exactly the maximum 1, while
    // the sufficient quotient (1 - 0.5) / (0.5 + 2^-53) rounds to 1 - 2^-52.
    const first: number = 1.25 + 2 ** -52;
    assert.equal((1 - 0.5) / ((2 * first) / 5) < 1, true);
    assert.equal(0.5 + (2 * first) / 5, 1);
    const curve = pair({ first, second: 0 }, 1);
    assert.ok(curve.success, curve.success ? "" : readGeometryFailureReason(curve));
    // The authored jet is never scaled.
    assert.equal(curve.value.first[0], first);
    assert.equal(curve.value.second[0], 0);
  });

  test("refuses an authored jet whose actual controls leave the range", () => {
    // The outer control 0.5 + 2 * 1.5 / 5 = 1.1 exceeds the maximum 1.
    const curve = pair({ first: 1.5, second: null }, 1);
    assert.deepEqual(readGeometryRefusal(curve), "source knot low: authored jet has no admitted range control hull; this sufficient hull refusal does not prove an actual curve violation");
  });

  test("narrows an unauthored jet by its quotient bound", () => {
    // Curvatures -12 and 0 give natural slopes 4 and -2. The first knot's
    // controls rise 4/5 and 8/5 - 12/20 = 1 above 0.5, so the factor is
    // 0.5 / 1 = 0.5; the second's rise 2/5 and 4/5 toward the first, so
    // 0.5 / 0.8 = 0.625. Both scaled hulls stay within the maximum 1.
    const knots: IAutoMovieViewPart.IKnot[] = [
      { site: "low", station: 0, value: 0.5 },
      { site: "high", station: 1, value: 0.5 },
    ];
    const curve = create(
      { xs: [0, 1], ys: [0.5, 0.5], curvatures: [-12, 0] },
      knots,
      { minimum: 0, maximum: 1 },
    );
    assert.ok(curve.success, curve.success ? "" : readGeometryFailureReason(curve));
    assert.deepEqual(
      [curve.value.first, curve.value.second],
      [[2, -1.25], [-6, 0]],
    );
  });

  test("keeps every jet when no range is declared", () => {
    const knots: IAutoMovieViewPart.IKnot[] = [
      { site: "low", station: 0, value: 0.5, jet: { first: 8, second: -2 } },
      { site: "high", station: 1, value: 0.5 },
    ];
    const curve = create(
      { xs: [0, 1], ys: [0.5, 0.5], curvatures: [0, 0] },
      knots,
      undefined,
    );
    assert.ok(curve.success);
    assert.deepEqual([curve.value.first[0], curve.value.second[0]], [8, -2]);
  });
});
