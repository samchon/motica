import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryImageObservation,
  IAutoMovieRecoveryResult,
  IAutoMovieRecoverySupportFitPolicy,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { fitRecoveryImageSupportLoft } from "./fitRecoveryImageSupportLoft";

describe("fitRecoveryImageSupportLoft", (): void => {
  const support: IAutoMovieRecoverySupportFitPolicy = {
    family: "finite-view-convex-support",
    maxViews: 3,
    maxRows: 12,
    maxSpans: 1,
    maximumResidualPx: 1,
    minimumSplineRatio: 0.01,
    generation: {
      tolerance: 0.01,
      maxPlanes: 64,
      maxEvents: 10_000,
      maxCells: 10_000,
      maxVertices: 10_000,
      minimumDirectionSine: 0.01,
    },
  };

  test("reports only the qualified lateral fit from witnessed supports", (): void => {
    const result = fitRecoveryImageSupportLoft(measuredSections(), support);
    assert.ok(result.success && result.type === "partial", recoveryReasons(result).join(" "));
    assert.deepEqual(recoveryReasons(result), [
      "Finite-view convex section approximation with supplied cameras and asserted rigidity; hidden concavity, caps and interior remain unobserved",
      "Common-domain interpolation and fitted supports are conditional on segmentation/calibration; true enclosure is not certified",
      "Boundary events and canonical incidence are binary64 numerical constructions, not interval certificates",
    ]);
  });

  test("retains the accepted support fit and coverage warnings at transfer", (): void => {
    const completed: ReturnType<typeof fitRecoveryImageSupportLoft> = fitRecoveryImageSupportLoft(measuredSections(), support);
    assert.ok(completed.success);
    const controller: AbortController = new AbortController();
    const result: ReturnType<typeof fitRecoveryImageSupportLoft> = fitRecoveryImageSupportLoft(measuredSections(), support, {
      cancelled: (): boolean => controller.signal.aborted,
      onProgress: (phase: string): void => {
        if (phase === "support-profile-candidate") controller.abort();
      },
    });
    assert.ok(!result.success && result.type === "cancelled");
    assert.equal(result.errors[0]?.path, "support-fit-transfer");
    assert.deepEqual(result.value, completed.value);
    assert.deepEqual(result.warnings, completed.warnings);
  });

  test("refuses invalid shared counts, residual and rank limits", (): void => {
    for (const key of ["maxViews", "maxRows", "maxSpans", "maximumResidualPx", "minimumSplineRatio"] as const)
      assertRefusal(fitRecoveryImageSupportLoft(measuredSections(), { ...support, [key]: 0 }), /invalid-support-fit:/u, key);
  });

  test("returns the original pixel chart finding before fitting support coefficients", (): void => {
    const observation: IAutoMovieRecoveryImageObservation = measuredSections();
    const row = observation.views[0]!.rows[0]!;
    row.lowerMm += 0.1;
    const result = fitRecoveryImageSupportLoft(observation, support);
    assert.ok(!result.success && result.type === "refused");
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "admission");
    assert.equal(result.errors[0]?.path, "$input.views[0].rows[0]");
    assert.equal(result.errors[0]?.value, row);
  });

  test("refuses invalid generation controls at support admission", (): void => {
    const invalid: readonly [keyof IAutoMovieRecoverySupportFitPolicy["generation"], number][] = [
      ["tolerance", 0],
      ["tolerance", -1],
      ["minimumDirectionSine", 0],
      ["minimumDirectionSine", 1],
      ["maxPlanes", 0],
      ["maxPlanes", -1],
      ["maxCells", 0],
      ["maxCells", -1],
      ["maxVertices", 0],
      ["maxVertices", -1],
      ["maxEvents", -1],
    ];
    for (const [key, value] of invalid)
      assertRefusal(
        fitRecoveryImageSupportLoft(measuredSections(), { ...support, generation: { ...support.generation, [key]: value } }),
        /invalid-support-fit:/u,
        key,
      );
  });

  test("preserves Engine vertex exhaustion and transfers no recovered value", (): void => {
    const result = fitRecoveryImageSupportLoft(measuredSections(), { ...support, generation: { ...support.generation, maxVertices: 1 } });
    assertRefusal(
      result,
      /support-vertex-budget-exhausted: the next interval exceeds the maximum number of render vertices/u,
      "one vertex cannot encode the supported section",
    );
    const finding = result.success ? undefined : result.errors[0];
    assert.ok(finding?.kind === "geometry");
    assert.deepEqual(
      [finding.source.kind, finding.source.path, finding.source.value],
      ["surface", "$input.maxVertices", 1],
    );
  });

  test("refuses a plane budget below both supports of every view", (): void => {
    // Three views keep six oriented supports, so five planes cannot hold them.
    assertRefusal(
      fitRecoveryImageSupportLoft(measuredSections(), { ...support, generation: { ...support.generation, maxPlanes: 5 } }),
      /support-plane-budget-exhausted/u,
      "five planes",
    );
  });

  test("returns cancelled before fitting and failed when the probe throws", (): void => {
    const cancelled = fitRecoveryImageSupportLoft(measuredSections(), support, { cancelled: (): boolean => true });
    assert.deepEqual(
      [cancelled.operator, cancelled.success, cancelled.type, cancelled.value, recoveryReasons(cancelled)],
      ["image-support-loft-v1", false, "cancelled", null, ["Cancelled before support fitting"]],
    );
    const failed = fitRecoveryImageSupportLoft(measuredSections(), support, {
      cancelled: (): boolean => {
        throw new Error("probe broke");
      },
    });
    assert.deepEqual(
      [failed.operator, failed.success, failed.type, failed.value, recoveryReasons(failed)],
      ["image-support-loft-v1", false, "failed", null, ["probe broke"]],
    );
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
          // Rows 4 to 1 have increasing centres, while columns 3 and 7
          // provide the two interior pixel edges in the supplied chart.
          rows: [15, 25, 35, 45].map((yMm: number) => ({ yMm, lowerMm: -20, upperMm: 20 })),
        }),
      ),
    };
  }
});
