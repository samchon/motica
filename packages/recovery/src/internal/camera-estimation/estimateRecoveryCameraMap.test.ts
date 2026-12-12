import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraMapEstimate,
  IAutoMovieRecoveryCameraMapInput,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { createRecoveryMapInput } from "../test/recovery/createRecoveryMapInput";
import { estimateRecoveryCameraMap } from "./estimateRecoveryCameraMap";

describe("estimateRecoveryCameraMap", (): void => {
  // One-pixel uniform images yield no features, so the triad completes with a
  // measured seed refusal.
  function createInput(): IAutoMovieRecoveryCameraMapInput {
    return createRecoveryMapInput(1, 1);
  }

  test("retains the completed observation when cancelled at the map checkpoint", (): void => {
    const completed: ReturnType<typeof estimateRecoveryCameraMap> = estimateRecoveryCameraMap(createInput());
    assert.ok(completed.success);
    const controller: AbortController = new AbortController();
    const result: IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraMapEstimate> = estimateRecoveryCameraMap(createInput(), {
      cancelled: (): boolean => controller.signal.aborted,
      onProgress: (phase: string): void => {
        if (phase === "camera-map-ready") controller.abort();
      },
    });
    assert.equal(result.success, false);
    assert.equal(result.type, "cancelled");
    assert.equal(result.errors[0]?.kind, "cancelled");
    assert.equal(result.errors[0]?.path, "camera-map-ready");
    assert.deepEqual(result.value?.poses, [null, null, null]);
    assert.deepEqual(result.value?.refusalReasons, ["seed-refused"]);
    assert.equal(result.value?.sources.length, 3);
    assert.deepEqual(result.value, completed.value);
    assert.deepEqual(result.warnings, completed.warnings);
  });
  function value(result: IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraMapEstimate>): IAutoMovieRecoveryCameraMapEstimate {
    if (!result.success || result.type !== "partial" || result.value === null)
      throw new Error(`completed partial value required: ${recoveryReasons(result).join()}`);
    return result.value;
  }

  test("completes an empty triad as a seed refusal with detached metadata", (): void => {
    const input: IAutoMovieRecoveryCameraMapInput = createInput();
    const estimate: IAutoMovieRecoveryCameraMapEstimate = value(
      estimateRecoveryCameraMap(input, {
        onProgress: (): void => {
          input.objectId = "changed";
          input.policy.maximumReprojectionErrorPx = 99;
          input.views[2].camera.focalPx[0] = 123;
        },
      }),
    );
    assert.deepEqual(
      [estimate.status, estimate.poses, estimate.landmarks, estimate.featureCounts, estimate.sources.length],
      ["refused", [null, null, null], [], [0, 0, 0], 3],
    );
    assert.deepEqual(
      [estimate.sources[2].camera.focalPx[0], estimate.objectId, estimate.policy.maximumReprojectionErrorPx],
      [760, "independent-analytic-triad", 2],
      "progress callbacks cannot rewrite the admitted copy",
    );
  });

  test("transfers no value after cancellation or an observer failure", (): void => {
    const before: AbortController = new AbortController();
    before.abort();
    const during: AbortController = new AbortController();
    const outcomes: IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraMapEstimate>[] = [
      estimateRecoveryCameraMap(createInput(), { cancelled: (): boolean => before.signal.aborted }),
      estimateRecoveryCameraMap(createInput(), { cancelled: (): boolean => during.signal.aborted, onProgress: (): void => during.abort() }),
      estimateRecoveryCameraMap(createInput(), {
        onProgress: (): void => {
          throw new Error("owned observer failure");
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

  test("refuses malformed input before any observation", (): void => {
    const malformed: [label: string, mutate: (value: IAutoMovieRecoveryCameraMapInput) => void][] = [
      ["blank scene identity", (value) => (value.objectId = " ")],
      ["missing third view", (value) => value.views.pop()],
      ["fourth view", (value) => value.views.push({ ...value.views[2], id: "fourth" })],
      ["duplicate view identity", (value) => (value.views[2].id = value.views[1].id)],
      ["empty provenance", (value) => (value.views[2].pixelProvenance = "")],
      ["sub-pixel width", (value) => (value.views[2].width = 0.5)],
      ["truncated RGB", (value) => (value.views[2].rgb8 = new Uint8Array(2))],
      ["invalid focal length", (value) => (value.views[2].camera.focalPx[1] = 0)],
      ["negative uncertainty", (value) => (value.views[2].camera.uncertaintyPx = -1)],
      ["over aggregate pixels", (value) => (value.budget.maxPixels = 2)],
      ["over seed pixels", (value) => (value.seedBudget.maxPixels = 1)],
      ["zero work", (value) => (value.budget.maxRefinementIterations = 0)],
      ["reversed map trial limits", (value) => (value.budget.minimumResectionTrials = value.budget.maxResectionTrials + 1)],
      ["reversed seed trial limits", (value) => (value.seedBudget.minimumRansacTrials = value.seedBudget.maxRansacTrials + 1)],
      ["more retained features than candidates", (value) => (value.seedBudget.maxFeatures = value.seedBudget.maxCandidates + 1)],
      ["zero inlier fraction", (value) => (value.policy.minimumResectionInlierFraction = 0)],
      ["low inlier count", (value) => (value.policy.minimumResectionInliers = 5)],
      ["right-angle parallax minimum", (value) => (value.policy.minimumPointParallaxDegrees = 90)],
      ["unit stopping confidence", (value) => (value.policy.samplingConfidence = 1)],
      ["negative seed", (value) => (value.policy.samplingSeed = -1)],
      ["seed above 32 bits", (value) => (value.seedPolicy.samplingSeed = 2 ** 32)],
      ["closed rank endpoint", (value) => (value.policy.minimumDesignSingularRatio = 1)],
      ["negative DLT ratio", (value) => (value.policy.maximumDltNullRatio = -1)],
      ["invalid seed descriptor ratio", (value) => (value.seedPolicy.descriptorDistanceRatio = 1)],
    ];
    for (const [label, mutate] of malformed) {
      const input: IAutoMovieRecoveryCameraMapInput = createInput();
      mutate(input);
      let called: boolean = false;
      const refused: IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraMapEstimate> = estimateRecoveryCameraMap(input, {
        onProgress: (): void => {
          called = true;
        },
      });
      assert.deepEqual([refused.success, refused.type, refused.value, called], [false, "refused", null, false], label);
      assert.ok(!refused.success, label);
      assert.equal(refused.errors[0]!.kind, "admission", label);
    }
  });

  test("keeps sparse evidence under the smallest admitted budgets and unsigned seed endpoints", (): void => {
    for (const seed of [0, 0xffffffff]) {
      const input: IAutoMovieRecoveryCameraMapInput = createInput();
      Object.assign(input.budget, {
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
      });
      Object.assign(input.policy, {
        minimumResectionInliers: 6,
        minimumResectionInlierFraction: 1,
        maximumDltNullRatio: 0,
        samplingSeed: seed,
      });
      input.seedBudget.maxPixels = 2;
      input.seedPolicy.samplingSeed = seed;
      const estimate: IAutoMovieRecoveryCameraMapEstimate = value(estimateRecoveryCameraMap(input));
      assert.deepEqual(
        [estimate.status, estimate.refusalReasons[0], estimate.sources.length, estimate.featureCounts],
        ["refused", "seed-refused", 3, [0, 0, 0]],
        `seed ${seed}`,
      );
    }
  });
});
