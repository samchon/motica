import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryLinkedTrack,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoverySceneGrowth,
  IAutoMovieRecoverySceneWork,
} from "@automovie/interface";

import { createRecoverySceneNumericalFixture } from "../test/recovery/createRecoverySceneNumericalFixture";
import { admitRecoveryCameraScene } from "../camera-estimation/admitRecoveryCameraScene";
import { linkRecoveryCameraTracks } from "../image-descriptors/linkRecoveryCameraTracks";
import { growRecoverySceneLandmarks } from "./growRecoverySceneLandmarks";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("growRecoverySceneLandmarks", (): void => {
  function present<T>(value: T | undefined): T {
    assert.ok(value !== undefined);
    return value;
  }
  // Points 0-23 are seen by views 0-2, points 24-47 by views 1-3 and points
  // 48-71 by views 2-4. With the generating poses of views 0-2 registered, the
  // first two groups have at least two registered observations.
  const fixture = createRecoverySceneNumericalFixture();
  const charts: IAutoMovieRecoveryCameraChartCreation.IResult[] = requireRecoveryValue(admitRecoveryCameraScene(fixture.input));
  const tracks: IAutoMovieRecoveryLinkedTrack[] =
    requireRecoveryValue(linkRecoveryCameraTracks(fixture.features, fixture.pairs, fixture.input.budget)).tracks;
  const poses: (IAutoMovieRecoveryMapPose | null)[] = fixture.poses.map((pose: IAutoMovieRecoveryMapPose, at: number) => (at < 3 ? pose : null));
  function ledger(): IAutoMovieRecoverySceneWork {
    return { cameraAttempts: 0, resectionTrials: 0, triangulations: 0, triangulationRefusals: 0, jointFits: 0, jointIterationAttempts: 0, linearWork: 0 };
  }
  function identity(track: Pick<IAutoMovieRecoveryLinkedTrack, "observations">): number {
    const first = track.observations[0];
    return fixture.identities[first.viewIndex][first.featureIndex];
  }
  function grow(initial: IAutoMovieRecoveryMapLandmark[], work: IAutoMovieRecoverySceneWork = ledger()): IAutoMovieRecoverySceneGrowth {
    return requireRecoveryValue(growRecoverySceneLandmarks(tracks, initial, poses, charts, fixture.input.policy, fixture.input.budget, work, (): undefined => undefined));
  }

  test("triangulates every track with two registered observations at its generating point", (): void => {
    const work: IAutoMovieRecoverySceneWork = ledger();
    let checkpoints: number = 0;
    const growth: IAutoMovieRecoverySceneGrowth = requireRecoveryValue(growRecoverySceneLandmarks(
      tracks,
      [],
      poses,
      charts,
      fixture.input.policy,
      fixture.input.budget,
      work,
      (): undefined => {
        checkpoints++;
      },
    ));
    // 24 points with three registered views and 24 with two.
    assert.deepEqual([growth.addedLandmarks, growth.addedObservations], [48, 24 * 3 + 24 * 2]);
    assert.deepEqual([work.triangulations, work.triangulationRefusals], [48, 0]);
    assert.equal(checkpoints, tracks.length, "one checkpoint per track");
    for (const landmark of growth.landmarks) {
      const point: [number, number, number] = fixture.points[identity(landmark)];
      assert.ok(
        landmark.point.every((value: number, axis: number): boolean => Math.abs(value - point[axis]) <= 1e-6),
        `point ${identity(landmark)}`,
      );
      assert.ok(landmark.observations.every((observation) => poses[observation.viewIndex] !== null), "registered observations only");
    }
  });

  test("extends an accepted landmark only by observations within the reprojection gate", (): void => {
    const track: IAutoMovieRecoveryLinkedTrack = present(tracks.find((item: IAutoMovieRecoveryLinkedTrack): boolean => identity(item) === 0));
    const seen = present(track.observations.find((observation) => observation.viewIndex === 0));
    const accepted: IAutoMovieRecoveryMapLandmark = { id: track.id, point: [...fixture.points[0]], observations: [{ ...seen }] };
    const growth: IAutoMovieRecoverySceneGrowth = grow([accepted]);
    const extended: IAutoMovieRecoveryMapLandmark = present(growth.landmarks.find((landmark) => landmark.id === track.id));
    assert.deepEqual(extended.observations.map((observation) => observation.viewIndex).sort(), [0, 1, 2]);
    assert.equal(growth.addedLandmarks, 47, "the accepted track is not triangulated again");
    assert.deepEqual(accepted.observations.length, 1, "the input landmark is not mutated");
    // A point 0.5 m away reprojects far outside the 2 px gate.
    const moved: IAutoMovieRecoveryMapLandmark = { ...accepted, point: [fixture.points[0][0] + 0.5, fixture.points[0][1], fixture.points[0][2]] };
    const kept: IAutoMovieRecoveryMapLandmark = present(grow([moved]).landmarks.find((landmark) => landmark.id === track.id));
    assert.equal(kept.observations.length, 1);
  });

  test("refuses duplicate accepted identities and support beyond the admitted limits", (): void => {
    const landmark: IAutoMovieRecoveryMapLandmark = { id: tracks[0].id, point: [0, 0, 10], observations: [] };
    assert.throws(() => grow([landmark, landmark]), /duplicate accepted track identity/u);
    assert.throws(
      () =>
        growRecoverySceneLandmarks(tracks, [], poses, charts, fixture.input.policy, { ...fixture.input.budget, maxTracks: 47 }, ledger(), (): undefined => undefined),
      /proposed retained support exceeds/u,
    );
  });
});
