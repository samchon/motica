import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryLinkedTrack,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoverySceneCheckpoint,
  IAutoMovieRecoverySceneWork,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoverySceneNumericalFixture } from "../test/recovery/createRecoverySceneNumericalFixture";
import { admitRecoveryCameraScene } from "../camera-estimation/admitRecoveryCameraScene";
import { linkRecoveryCameraTracks } from "../image-descriptors/linkRecoveryCameraTracks";
import { completeRecoverySceneCheckpoint } from "./completeRecoverySceneCheckpoint";

describe("completeRecoverySceneCheckpoint", (): void => {
  // With the generating poses of views 0-2 the 48 points seen twice among
  // them are proposed and fit; points 48-71 have one registered view.
  const fixture = createRecoverySceneNumericalFixture();
  const charts: IAutoMovieRecoveryCameraChartCreation.IResult[] = requireRecoveryValue(admitRecoveryCameraScene(fixture.input));
  const tracks: IAutoMovieRecoveryLinkedTrack[] =
    requireRecoveryValue(linkRecoveryCameraTracks(fixture.features, fixture.pairs, fixture.input.budget)).tracks;
  const poses: (IAutoMovieRecoveryMapPose | null)[] = fixture.poses.map((pose: IAutoMovieRecoveryMapPose, at: number) => (at < 3 ? pose : null));
  function ledger(): IAutoMovieRecoverySceneWork {
    return { cameraAttempts: 0, resectionTrials: 0, triangulations: 0, triangulationRefusals: 0, jointFits: 0, jointIterationAttempts: 0, linearWork: 0 };
  }

  test("accepts the exact component and keeps its generating poses", (): void => {
    const proposals: [number, number][] = [];
    const work: IAutoMovieRecoverySceneWork = ledger();
    const checkpoint: ReturnType<typeof completeRecoverySceneCheckpoint> = completeRecoverySceneCheckpoint(
      poses,
      [],
      tracks,
      charts,
      fixture.input.policy,
      fixture.input.budget,
      work,
      (): undefined => undefined,
      (points: number, observations: number): undefined => {
        proposals.push([points, observations]);
      },
    );
    assert.ok(checkpoint.success);
    const result: IAutoMovieRecoverySceneCheckpoint = checkpoint.value;
    assert.deepEqual([result.accepted, result.reasons, result.landmarks.length], [true, [], 48]);
    assert.deepEqual(proposals[0], [48, 120], "the first proposal holds every triangulated observation");
    result.poses.forEach((pose: IAutoMovieRecoveryMapPose | null, at: number): void => {
      const truth: IAutoMovieRecoveryMapPose | null = poses[at];
      assert.ok(
        truth === null
          ? pose === null
          : pose !== null &&
              pose.rotation.every((value: number, axis: number): boolean => Math.abs(value - truth.rotation[axis]) <= 1e-6) &&
              pose.translation.every((value: number, axis: number): boolean => Math.abs(value - truth.translation[axis]) <= 1e-6),
        `camera ${at}`,
      );
    });
    assert.ok(result.maximumReprojectionErrorPx !== null && result.maximumReprojectionErrorPx <= 1e-6, `${result.maximumReprojectionErrorPx}`);
    assert.ok(work.jointFits >= 1, "at least one joint fit");
    const [first] = poses;
    assert.ok(first !== null);
    assert.ok(first.translation.every((value: number): boolean => value === 0), "the input poses are not mutated");
  });

  test("requires views zero and one to anchor the active component", (): void => {
    for (const anchors of [
      [null, poses[1], poses[2], null, null],
      [poses[0], null, poses[2], null, null],
    ])
      assert.throws(
        () => completeRecoverySceneCheckpoint(anchors, [], tracks, charts, fixture.input.policy, fixture.input.budget, ledger(), (): undefined => undefined),
        /explicit seed must anchor active component/u,
      );
  });
});
