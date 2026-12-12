import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraSceneEstimate,
  IAutoMovieRecoverySceneAttempt,
  IAutoMovieRecoverySceneCandidate,
  IAutoMovieRecoverySceneRegistration,
} from "@automovie/interface";

import { createRecoverySceneNumericalFixture } from "../test/recovery/createRecoverySceneNumericalFixture";
import { admitRecoveryCameraScene } from "../camera-estimation/admitRecoveryCameraScene";
import { createRecoveryCameraScene } from "../camera-estimation/createRecoveryCameraScene";
import { describeRecoverySceneRegistration } from "./describeRecoverySceneRegistration";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("describeRecoverySceneRegistration", (): void => {
  // One completed five-view scene, whose fields each case varies.
  const fixture = createRecoverySceneNumericalFixture();
  const scene: IAutoMovieRecoveryCameraSceneEstimate = requireRecoveryValue(createRecoveryCameraScene(
    fixture.input,
    fixture.features,
    requireRecoveryValue(admitRecoveryCameraScene(fixture.input)),
    fixture.pairs,
    fixture.comparisons,
    (): undefined => undefined,
  ));
  const minimum: number = scene.policy.minimumResectionInliers;
  const candidate: IAutoMovieRecoverySceneCandidate = { landmark: 0, observation: { viewIndex: 0, featureIndex: 0, pixel: [0, 0] } };
  function support(...counts: number[]): IAutoMovieRecoverySceneCandidate[][] {
    return counts.map((count: number): IAutoMovieRecoverySceneCandidate[] => new Array<IAutoMovieRecoverySceneCandidate>(count).fill(candidate));
  }
  function attempt(viewIndex: number, revision: number, reasons: string[]): IAutoMovieRecoverySceneAttempt {
    return { ...scene.attempts[0], viewIndex, revision, outcome: "resection-refused", reasons };
  }

  test("reports a registered view with its last attempt and candidates", (): void => {
    const rows: IAutoMovieRecoverySceneRegistration[] = describeRecoverySceneRegistration(scene, support(0, 0, 30, 31, 32));
    assert.deepEqual(
      rows.map((row: IAutoMovieRecoverySceneRegistration) => [row.viewIndex, row.status, row.candidates, row.lastAttempt, row.reasons]),
      [
        [0, "registered", 0, null, []],
        [1, "registered", 0, null, []],
        [2, "registered", 30, 0, []],
        [3, "registered", 31, 1, []],
        [4, "registered", 32, 2, []],
      ],
    );
  });

  test("reports every unregistered view by the first reason that applies", (): void => {
    const poses = scene.poses.map((pose, at: number) => (at < 2 ? pose : null));
    const varied: IAutoMovieRecoveryCameraSceneEstimate = {
      ...scene,
      poses,
      registeredViews: [0, 1],
      revision: 4,
      stopReason: "no-qualified-growth",
      attempts: [attempt(2, 4, ["resection-consensus-unavailable"]), attempt(3, 3, ["stale"])],
    };
    const rows: IAutoMovieRecoverySceneRegistration[] = describeRecoverySceneRegistration(varied, support(0, 0, minimum, minimum, minimum - 1));
    assert.deepEqual(
      rows.slice(2).map((row: IAutoMovieRecoverySceneRegistration) => [row.status, row.lastAttempt, row.reasons]),
      [
        // Refused in the final revision keeps that attempt's reasons.
        ["refused", 0, ["resection-consensus-unavailable"]],
        // Refused in an earlier revision was never retried.
        ["not-attempted", 1, ["no-remaining-qualified-transaction"]],
        // Too little existing-map support for a resection.
        ["insufficient-support", null, ["insufficient-distinct-existing-map-support"]],
      ],
    );
    const exhausted: IAutoMovieRecoverySceneRegistration[] = describeRecoverySceneRegistration(
      { ...varied, stopReason: "budget-exhausted" },
      support(0, 0, minimum, minimum, minimum),
    );
    assert.deepEqual(exhausted[4].reasons, ["scene-work-budget-exhausted-before-attempt"]);
  });

  test("reports every view as not attempted without a seed component", (): void => {
    const rows: IAutoMovieRecoverySceneRegistration[] = describeRecoverySceneRegistration(
      { ...scene, poses: scene.poses.map(() => null), registeredViews: [], attempts: [] },
      support(9, 9, 9, 9, 9),
    );
    assert.ok(
      rows.every((row: IAutoMovieRecoverySceneRegistration): boolean => row.status === "not-attempted" && row.reasons[0] === "seed-component-unavailable"),
      JSON.stringify(rows),
    );
  });
});
