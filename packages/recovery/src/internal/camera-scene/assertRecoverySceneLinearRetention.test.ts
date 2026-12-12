import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryCameraSceneBudget } from "@automovie/interface";

import { assertRecoverySceneLinearRetention } from "./assertRecoverySceneLinearRetention";

describe("assertRecoverySceneLinearRetention", (): void => {
  function budget(entries: number): IAutoMovieRecoveryCameraSceneBudget {
    return {
      maxPixels: 1,
      maxDescriptorPairs: 1,
      maxTracks: 1,
      maxObservations: 1,
      maxResectionTrials: 1,
      minimumResectionTrials: 1,
      maxLocalRefinements: 1,
      maxRefinementIterations: 1,
      maxLinearEntries: 1,
      maxSingularSweeps: 1,
      maxViews: 2,
      maxCameraAttempts: 1,
      maxTotalResectionTrials: 1,
      maxTriangulations: 1,
      maxJointFits: 1,
      maxLinearWork: 1,
      maxResidentLinearEntries: entries,
    };
  }

  function refusal(call: () => ReturnType<typeof assertRecoverySceneLinearRetention>): string | null {
    const result: ReturnType<typeof assertRecoverySceneLinearRetention> = call();
    return result.success ? null : (result.errors[0]?.kind ?? null);
  }

  test("charges the scene's reduced linear storage at its inclusive limit", (): void => {
    // Five reduced camera columns need 16 * 25 + 64 fixed entries. One
    // observation and one point add 16 * 9 and 12 * 9 entries.
    assert.deepEqual(
      [
        refusal(() => assertRecoverySceneLinearRetention(budget(716), 2, 1, 1)),
        refusal(() => assertRecoverySceneLinearRetention(budget(715), 2, 1, 1)),
        refusal(() => assertRecoverySceneLinearRetention(budget(726), 2, 1, 1, 10)),
        refusal(() => assertRecoverySceneLinearRetention(budget(725), 2, 1, 1, 10)),
        refusal(() => assertRecoverySceneLinearRetention(budget(1_000_000), 1, 1, 1)),
      ],
      [null, "scene-budget", null, "scene-budget", "scene-budget"],
      "the slots",
    );
    assert.deepEqual(
      [464, 463].map((amount: number): string | null =>
        refusal(() => assertRecoverySceneLinearRetention(budget(amount), 2, 0, 0, 0)),
      ),
      [null, "scene-budget"],
      "zero populations consume only base slots",
    );
  });

  test("refuses negative populations and an unsafe derived total", (): void => {
    for (const [label, cameras, observations, landmarks, transient, capacity] of [
      ["cameras", -1, 0, 0, 0, 10_000],
      ["observations", 2, -1, 0, 0, 10_000],
      ["landmarks", 2, 0, -1, 0, 10_000],
      ["transient slots", 2, 0, 0, -1, 10_000],
      ["capacity", 2, 0, 0, 0, -1],
    ] as const)
      assert.equal(
        refusal(() => assertRecoverySceneLinearRetention(budget(capacity), cameras, observations, landmarks, transient)),
        "scene-budget",
        `negative ${label} refuses`,
      );
    assert.equal(
      refusal(() => assertRecoverySceneLinearRetention(budget(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER, 0, 0)),
      "scene-budget",
      "safe inputs with an unsafe derived total refuse",
    );
  });
});
