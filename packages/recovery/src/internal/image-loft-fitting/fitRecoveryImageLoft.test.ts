import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryImageFitPolicy,
  IAutoMovieRecoveryImageObservation,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { fitRecoveryImageLoft } from "./fitRecoveryImageLoft";

describe("fitRecoveryImageLoft", (): void => {
  const ellipse: IAutoMovieRecoveryImageFitPolicy = {
    family: "aligned-elliptical-sections",
    maxViews: 3,
    maxRows: 12,
    maxSpans: 1,
    maximumResidualPx: 1,
    minimumDirectionRatio: 0.01,
    minimumSplineRatio: 0.01,
  };

  test("refuses invalid shared counts, residual and rank limits", (): void => {
    for (const key of ["maxViews", "maxRows", "maxSpans", "maximumResidualPx", "minimumSplineRatio"] as const)
      assertRefusal(fitRecoveryImageLoft(measuredSections(), { ...ellipse, [key]: 0 }), /invalid-image-fit:/u, key);
  });

  test("refuses an elliptic fit with a zero or unit direction threshold", (): void => {
    for (const minimumDirectionRatio of [0, 1])
      assertRefusal(
        fitRecoveryImageLoft(measuredSections(), { ...ellipse, minimumDirectionRatio }),
        /invalid-image-fit:/u,
        String(minimumDirectionRatio),
      );
  });

  test("refuses fewer than three views and more views than the budget", (): void => {
    const observation: IAutoMovieRecoveryImageObservation = measuredSections();
    assertRefusal(
      fitRecoveryImageLoft({ ...observation, views: observation.views.slice(0, 2) }, ellipse),
      /invalid-image-fit:/u,
      "two views",
    );
    assertRefusal(fitRecoveryImageLoft(observation, { ...ellipse, maxViews: 2 }), /invalid-image-fit:/u, "budget of two");
  });

  test("refuses an unnamed object or frame", (): void => {
    assertRefusal(fitRecoveryImageLoft({ ...measuredSections(), objectId: " " }, ellipse), /invalid-image-fit:/u, "object");
    assertRefusal(fitRecoveryImageLoft({ ...measuredSections(), frame: "" }, ellipse), /invalid-image-fit:/u, "frame");
  });

  test("reports the original view row rejected by its metric pixel chart", (): void => {
    const observation: IAutoMovieRecoveryImageObservation = measuredSections();
    const row = observation.views[0]!.rows[0]!;
    row.lowerMm += 0.1;
    const result = fitRecoveryImageLoft(observation, ellipse);
    assert.ok(!result.success && result.type === "refused");
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "admission");
    assert.equal(result.errors[0]?.path, "$input.views[0].rows[0]");
    assert.equal(result.errors[0]?.value, row);
  });

  test("returns cancelled before fitting and failed when the probe throws", (): void => {
    const cancelled = fitRecoveryImageLoft(measuredSections(), ellipse, { cancelled: (): boolean => true });
    assert.deepEqual(
      [cancelled.operator, cancelled.success, cancelled.type, cancelled.value, recoveryReasons(cancelled)],
      ["image-elliptic-loft-v1", false, "cancelled", null, ["Cancelled before image fitting"]],
    );
    const failed = fitRecoveryImageLoft(measuredSections(), ellipse, {
      cancelled: (): boolean => {
        throw new Error("probe broke");
      },
    });
    assert.deepEqual(
      [failed.operator, failed.success, failed.type, failed.value, recoveryReasons(failed)],
      ["image-elliptic-loft-v1", false, "failed", null, ["probe broke"]],
    );
  });

  test("retains an accepted elliptic fit on cancellation at transfer", (): void => {
    const completed: ReturnType<typeof fitRecoveryImageLoft> = fitRecoveryImageLoft(measuredSections(), ellipse);
    assert.ok(completed.success);
    let polls: number = 0;
    const result: ReturnType<typeof fitRecoveryImageLoft> = fitRecoveryImageLoft(measuredSections(), ellipse, {
      cancelled: (): boolean => ++polls === 3,
    });
    assert.ok(!result.success);
    assert.equal(result.type, "cancelled");
    assert.deepEqual(result.value, completed.value);
    assert.deepEqual(result.warnings, completed.warnings);
    assert.deepEqual(recoveryReasons(result), ["Cancelled before fit transfer"]);
  });

  function assertRefusal(result: IAutoMovieRecoveryResult<unknown>, diagnostic: RegExp, label: string): void {
    assert.equal(result.type, "refused", label);
    assert.equal(result.success, false, label);
    assert.equal(result.value, null, label);
    assert.match(recoveryReasons(result).join(" "), diagnostic, label);
  }

  /** Three supplied orthographic views of four constant-width support rows. */
  function measuredSections(): IAutoMovieRecoveryImageObservation {
    return {
      objectId: "four-constant-support-rows",
      frame: "registered-millimetres",
      cohort: "analytic",
      method: "fixed-background-channel-distance-v1",
      views: [0, Math.PI / 4, Math.PI / 2].map(
        (azimuthRadians: number, index: number): IAutoMovieRecoveryImageObservation["views"][number] => ({
          id: "section-view-" + index,
          sourceSha256: String(index).repeat(64),
          pixelProvenance: "authored dense orthographic support rows",
          width: 10,
          height: 6,
          camera: {
            type: "horizontal-orthographic",
            calibration: "supplied",
            azimuthRadians,
            pixelPitchMm: 10,
            principalPointPx: [5, 6],
          },
          quantizationMm: 5,
          rows: [15, 25, 35, 45].map((yMm: number) => ({ yMm, lowerMm: -20, upperMm: 20 })),
        }),
      ),
    };
  }
});
