import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraSceneEstimate,
  IAutoMovieRecoveryCameraSceneInput,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { createRecoverySceneInput } from "../test/recovery/createRecoverySceneInput";
import { estimateRecoveryCameraScene } from "./estimateRecoveryCameraScene";

describe("estimateRecoveryCameraScene", (): void => {
  // One-pixel uniform images yield no features, so extraction completes
  // without qualifying any camera.
  function createInput(): IAutoMovieRecoveryCameraSceneInput {
    return createRecoverySceneInput(1, 1);
  }
  function value(result: IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraSceneEstimate>): IAutoMovieRecoveryCameraSceneEstimate {
    if (!result.success || result.type !== "partial" || result.value === null)
      throw new Error(`completed partial value required: ${recoveryReasons(result).join()}`);
    return result.value;
  }

  test("retains the ready sparse scene and its coverage limits on cancellation", (): void => {
    const completed: ReturnType<typeof estimateRecoveryCameraScene> = estimateRecoveryCameraScene(createInput());
    assert.ok(completed.success);
    const controller: AbortController = new AbortController();
    const result: ReturnType<typeof estimateRecoveryCameraScene> = estimateRecoveryCameraScene(createInput(), {
      cancelled: (): boolean => controller.signal.aborted,
      onProgress: (phase: string): void => {
        if (phase === "camera-scene-ready") controller.abort();
      },
    });
    assert.ok(!result.success && result.type === "cancelled");
    assert.equal(result.errors[0]?.path, "camera-scene-ready");
    assert.deepEqual(result.value, completed.value);
    assert.deepEqual(result.warnings, completed.warnings);
  });

  test("completes empty extraction without claiming scene qualification", (): void => {
    const input: IAutoMovieRecoveryCameraSceneInput = createInput();
    const estimate: IAutoMovieRecoveryCameraSceneEstimate = value(
      estimateRecoveryCameraScene(input, {
        onProgress: (): void => {
          input.objectId = "mutated";
          input.policy.maximumReprojectionErrorPx = 99;
          input.views[4].camera.focalPx[0] = 1;
        },
      }),
    );
    assert.deepEqual(
      [
        estimate.status,
        estimate.sources.length,
        estimate.poses,
        estimate.registration.map((row) => row.status),
        estimate.featureCounts,
        estimate.work.jointFits,
        estimate.refusedSeedJoint,
      ],
      ["refused", 5, [null, null, null, null, null], new Array<string>(5).fill("not-attempted"), [0, 0, 0, 0, 0], 0, undefined],
    );
    assert.deepEqual(
      [estimate.objectId, estimate.policy.maximumReprojectionErrorPx, estimate.sources[4].camera.focalPx[0]],
      ["analytic-visibility-chain", 2, 820],
      "progress callbacks cannot rewrite the admitted copy",
    );
  });

  test("publishes no value after cancellation or an observer failure", (): void => {
    const before: AbortController = new AbortController();
    before.abort();
    const during: AbortController = new AbortController();
    const outcomes: IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraSceneEstimate>[] = [
      estimateRecoveryCameraScene(createInput(), { cancelled: (): boolean => before.signal.aborted }),
      estimateRecoveryCameraScene(createInput(), { cancelled: (): boolean => during.signal.aborted, onProgress: (): void => during.abort() }),
      estimateRecoveryCameraScene(createInput(), {
        onProgress: (): void => {
          // A geometry-like message must not be swallowed as a candidate refusal.
          throw new Error("camera-map: observer is not a numerical candidate refusal");
        },
      }),
    ];
    assert.deepEqual(
      outcomes.map((outcome) => [outcome.success, outcome.type, outcome.value]),
      [
        [false, "cancelled", null],
        [false, "cancelled", null],
        [false, "failed", null],
      ],
    );
  });

  test("refuses malformed input before any scene observation", (): void => {
    const malformed: [label: string, mutate: (value: IAutoMovieRecoveryCameraSceneInput) => void][] = [
      ["two views", (value) => (value.views = value.views.slice(0, 2))],
      ["extra view beyond cap", (value) => (value.budget.maxViews = 4)],
      ["aggregate pixel exhaustion", (value) => (value.budget.maxPixels = 4)],
      ["seed pixel exhaustion", (value) => (value.seedBudget.maxPixels = 1)],
      ["duplicate fourth view ID", (value) => (value.views[3].id = value.views[1].id)],
      ["fourth view missing bytes", (value) => (value.views[3].rgb8 = new Uint8Array(2))],
      ["fourth view invalid chart", (value) => (value.views[3].camera.focalPx[0] = 0)],
      ["zero view cap", (value) => (value.budget.maxViews = 0)],
      ["zero linear work", (value) => (value.budget.maxLinearWork = 0)],
      ["invalid inherited policy", (value) => (value.policy.maximumDltNullRatio = 1)],
    ];
    for (const [label, mutate] of malformed) {
      const input: IAutoMovieRecoveryCameraSceneInput = createInput();
      mutate(input);
      let observed: boolean = false;
      const outcome: IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraSceneEstimate> = estimateRecoveryCameraScene(input, {
        onProgress: (): void => {
          observed = true;
        },
      });
      assert.deepEqual([outcome.success, outcome.type, outcome.value, observed], [false, "refused", null, false], label);
      assert.ok(!outcome.success, label);
      assert.equal(outcome.errors[0]!.kind, "admission", label);
    }
  });

  test("keeps a seed refusal for three images under the smallest positive scene limits", (): void => {
    const input: IAutoMovieRecoveryCameraSceneInput = createInput();
    input.views = input.views.slice(0, 3);
    Object.assign(input.budget, {
      maxViews: 3,
      maxPixels: 3,
      maxDescriptorPairs: 1,
      maxTracks: 1,
      maxObservations: 1,
      maxResectionTrials: 1,
      minimumResectionTrials: 1,
      maxLocalRefinements: 1,
      maxRefinementIterations: 1,
      maxLinearEntries: 1,
      maxSingularSweeps: 1,
      maxCameraAttempts: 1,
      maxTotalResectionTrials: 1,
      maxTriangulations: 1,
      maxJointFits: 1,
      maxLinearWork: 1,
      maxResidentLinearEntries: 1,
    });
    input.seedBudget.maxPixels = 2;
    const estimate: IAutoMovieRecoveryCameraSceneEstimate = value(estimateRecoveryCameraScene(input));
    assert.deepEqual(
      [
        estimate.stopReason,
        estimate.poses.length,
        estimate.sources.map((source) => source.id),
        estimate.registration.length,
        estimate.unregisteredViews,
        estimate.work.cameraAttempts,
      ],
      ["seed-refused", 3, input.views.map((view) => view.id), 3, [0, 1, 2], 0],
    );
  });
});
