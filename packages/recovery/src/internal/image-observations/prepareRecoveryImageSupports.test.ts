import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryImageObservation } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { prepareRecoveryImageSupports } from "./prepareRecoveryImageSupports";

describe("prepareRecoveryImageSupports", (): void => {
  const limits = { maxViews: 3, maxRows: 16 };

  test("intersects the view stations and reads each support at every common station", (): void => {
    const result = requireRecoveryValue(prepareRecoveryImageSupports(
      observation([
        [25, 65, (k: number) => [k % 2 ? -20 : -10, 20]],
        [35, 75, () => [-30, 10]],
        [35, 65, () => [-10, 30]],
      ]),
      limits,
    ));
    // Rows 25..65, 35..75 and 35..65 share only the interval [35, 65].
    assert.equal(result.lower, 35);
    assert.equal(result.upper, 65);
    assert.deepEqual(result.stations, [35, 45, 55, 65]);
    assert.deepEqual(
      result.supports[0].map((s) => [s.lowerMm, s.upperMm]),
      [[-20, 20], [-10, 20], [-20, 20], [-10, 20]],
    );
    assert.deepEqual(result.supports[1], Array.from({ length: 4 }, () => ({ lowerMm: -30, upperMm: 10 })));
    assert.deepEqual(result.supports[2], Array.from({ length: 4 }, () => ({ lowerMm: -10, upperMm: 30 })));
    // Azimuth 0 looks along +x and azimuth pi/2 along +y.
    assert.deepEqual(result.directions[0], { c: 1, s: 0 });
    assert.equal(result.directions[1].s, 1);
    assert.ok(Math.abs(result.directions[1].c) < 1e-15);
  });

  test("refuses disjoint and too short common support intervals", (): void => {
    const full = (): [number, number] => [-20, 20];
    const disjoint = prepareRecoveryImageSupports(observation([[25, 55, full], [65, 95, full], [25, 55, full]]), limits);
    assert.ok(!disjoint.success);
    assert.equal(disjoint.value, null);
    assert.match(disjoint.errors[0]!.reason, /missing-common-support/u);
    // The views share [45, 55], only two stations.
    const short = prepareRecoveryImageSupports(observation([[25, 55, full], [45, 75, full], [25, 55, full]]), limits);
    assert.ok(!short.success);
    assert.equal(short.value, null);
    assert.match(short.errors[0]!.reason, /insufficient-common-support/u);
  });

  test("refuses view counts, row budgets and view identities outside the admitted domain", (): void => {
    const full = (): [number, number] => [-20, 20];
    const valid = observation([[25, 55, full], [25, 55, full], [25, 55, full]]);
    const duplicate = { ...valid, views: [valid.views[0], valid.views[0], valid.views[2]] };
    const coarse = { ...valid, views: [{ ...valid.views[0], quantizationMm: 10 }, ...valid.views.slice(1)] };
    const cases: [IAutoMovieRecoveryImageObservation, typeof limits, RegExp][] = [
      [{ ...valid, views: valid.views.slice(0, 2) }, limits, /invalid-image-support/u],
      [valid, { ...limits, maxViews: 2 }, /invalid-image-support/u],
      // Twelve rows cross a budget of eleven while the third view is read.
      [valid, { ...limits, maxRows: 11 }, /budget-exhausted/u],
      [duplicate, limits, /invalid-observation: .* at 1/u],
      [coarse, limits, /invalid-observation: .* at 0/u],
    ];
    for (const [input, budget, reason] of cases) {
      const refused = prepareRecoveryImageSupports(input, budget);
      assert.ok(!refused.success);
      assert.equal(refused.value, null);
      assert.match(refused.errors[0]!.reason, reason);
    }
  });

  /**
   * Three views at azimuths 0, pi/2 and pi on a 10 mm pitch chart whose
   * principal point (5, 12) puts rows y = 25..105 on integer pixel rows.
   */
  function observation(
    spans: readonly [number, number, (k: number) => [number, number]][],
  ): IAutoMovieRecoveryImageObservation {
    return {
      objectId: "common-support",
      frame: "registered-millimetres",
      cohort: "analytic",
      method: "fixed-background-channel-distance-v1",
      views: spans.map(([first, last, width], index: number): IAutoMovieRecoveryImageObservation["views"][number] => ({
        id: "view-" + index,
        sourceSha256: String(index).repeat(64),
        pixelProvenance: "authored dense orthographic support rows",
        width: 10,
        height: 12,
        camera: {
          type: "horizontal-orthographic",
          calibration: "supplied",
          azimuthRadians: (index * Math.PI) / 2,
          pixelPitchMm: 10,
          principalPointPx: [5, 12],
        },
        quantizationMm: 5,
        rows: Array.from({ length: (last - first) / 10 + 1 }, (_, k: number) => {
          const [lowerMm, upperMm] = width(k);
          return { yMm: first + 10 * k, lowerMm, upperMm };
        }),
      })),
    };
  }
});
