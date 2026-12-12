import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMoviePolylineFitInput,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { observeRecoveryPolyline } from "./observeRecoveryPolyline";

describe("observeRecoveryPolyline", (): void => {
  function path(
    pointsMm: AutoMovieVector3Tuple[],
    patch: Partial<IAutoMoviePolylineFitInput> = {},
  ): IAutoMoviePolylineFitInput {
    return {
      name: "edge",
      pointsMm,
      closed: false,
      corners: [],
      toleranceMm: 0.1,
      maxSpans: 1,
      parameterization: "chord",
      ...patch,
    };
  }

  const line: AutoMovieVector3Tuple[] = [
    [0, 0, 0],
    [3, 0, 0],
  ];

  test("returns a complete fit in the requested basis with progress at both ends", (): void => {
    const progress: [string, number, number][] = [];
    const bezier = observeRecoveryPolyline(path(line), {
      curveFormat: "bezier",
      onProgress: (stage: string, done: number, total: number): void => {
        progress.push([stage, done, total]);
      },
    });
    assert.ok(bezier.success && bezier.value !== null);
    assert.equal(bezier.type, "complete");
    assert.equal(bezier.operator, "ordered-polyline-v1");
    assert.deepEqual(recoveryReasons(bezier), []);
    assert.equal(bezier.value.curve.type, "cubicBezier");
    assert.deepEqual(progress, [
      ["polyline-fit", 0, 1],
      ["polyline-fit", 1, 1],
    ]);
    const hermite = observeRecoveryPolyline(path(line), { curveFormat: "hermite" });
    assert.ok(hermite.success && hermite.value !== null);
    assert.equal(hermite.value.curve.type, "cubicHermite");
  });

  test("reports an unmet tolerance as a partial result", (): void => {
    // A bent three-point path splits into two-point spans, which are kept above the tolerance.
    const result = observeRecoveryPolyline(
      path(
        [
          [0, 0, 0],
          [1, 1, 0],
          [2, 0, 0],
        ],
        { toleranceMm: 1e-9, maxSpans: 2 },
      ),
      { curveFormat: "bezier" },
    );
    assert.ok(result.success);
    assert.equal(result.type, "partial");
    assert.deepEqual(recoveryReasons(result), [
      "The requested finite-polyline tolerance remains unresolved",
    ]);
  });

  test("refuses an unnamed polyline and preserves an invalid fitting budget", (): void => {
    const refused = observeRecoveryPolyline(path(line, { name: "  " }), { curveFormat: "bezier" });
    assert.deepEqual(
      [refused.operator, refused.success, refused.type, refused.value, recoveryReasons(refused)],
      [
        "ordered-polyline-v1",
        false,
        "refused",
        null,
        [
          "A named ordered physical polyline, declared closure/corners and supported coefficient basis are required",
        ],
      ],
    );
    const failed = observeRecoveryPolyline(path(line, { maxSpans: 0 }), { curveFormat: "bezier" });
    assert.deepEqual(
      [failed.operator, failed.success, failed.type, failed.value, recoveryReasons(failed)],
      ["ordered-polyline-v1", false, "refused", null, ["Fitting needs a positive tolerance and a span budget of at least one"]],
    );
    assert.ok(!failed.success);
    assert.equal(failed.errors[0]?.path, "$input.maxSpans");
  });

  test("names the stage a cancellation stopped", (): void => {
    const completed: ReturnType<typeof observeRecoveryPolyline<"bezier">> = observeRecoveryPolyline(path(line), { curveFormat: "bezier" });
    assert.ok(completed.success);
    const stops: string[][] = [];
    // The fit polls four times: before and after naming, after fitting, after progress.
    for (let at: number = 1; at <= 4; at++) {
      let polls: number = 0;
      const result: ReturnType<typeof observeRecoveryPolyline<"bezier">> = observeRecoveryPolyline(path(line), {
        curveFormat: "bezier",
        cancelled: (): boolean => ++polls >= at,
      });
      assert.equal(result.success, false);
      assert.equal(result.type, "cancelled");
      assert.deepEqual(result.value, at < 3 ? null : completed.value);
      if (at >= 3) assert.deepEqual(result.warnings, completed.warnings);
      stops.push(recoveryReasons(result));
    }
    assert.deepEqual(stops, [
      ["Cancelled before fitting"],
      ["Cancelled before fitting"],
      ["Cancelled before coefficient return"],
      ["Cancelled before coefficient return"],
    ]);
  });
});
