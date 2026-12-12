import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapEstimate,
  IAutoMovieRecoveryImageFeaturesMatching,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryTrackPair,
} from "@automovie/interface";

import { recoveryCancellation } from "../cancellation/recoveryCancellation";
import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { admitRecoveryCameraMap } from "./admitRecoveryCameraMap";
import { createRecoveryCameraMap } from "./createRecoveryCameraMap";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("createRecoveryCameraMap", (): void => {
  // Three prescribed cameras in the first camera's unit-baseline gauge see
  // forty nonplanar points; feature i is point i in every view.
  const fixture = createRecoveryMapNumericalFixture();
  const charts: IAutoMovieRecoveryCameraChartCreation.IResult[] = requireRecoveryValue(admitRecoveryCameraMap(fixture.input));

  function matches(first: number, second: number, count: number): IAutoMovieRecoveryImageFeaturesMatching.IResult {
    return fixture.pixels[first].slice(0, count).map((pixel: [number, number], at: number) => ({
      firstIndex: at,
      secondIndex: at,
      first: pixel,
      second: fixture.pixels[second][at],
      squaredDescriptorDistance: 0,
      descriptorDistanceRatio: 0,
    }));
  }
  function pairs(seedMatches: number): IAutoMovieRecoveryTrackPair[] {
    const indices: [number, number][] = [
      [0, 1],
      [0, 2],
      [1, 2],
    ];
    return indices.map(([first, second]: [number, number]): IAutoMovieRecoveryTrackPair => {
      const count: number = first === 0 && second === 1 ? seedMatches : 40;
      return { first, second, forward: matches(first, second, count), reverse: matches(second, first, count) };
    });
  }
  function create(seedMatches: number): IAutoMovieRecoveryCameraMapEstimate {
    return requireRecoveryValue(createRecoveryCameraMap(fixture.input, fixture.features, charts, pairs(seedMatches), 0, (): undefined => undefined));
  }
  function near(actual: readonly number[], expected: readonly number[], tolerance: number): boolean {
    return actual.length === expected.length && actual.every((value: number, at: number): boolean => Math.abs(value - expected[at]) <= tolerance);
  }

  for (const phase of ["camera-qualification", "joint-refinement"])
    test(`retains measured work when ${phase} is cancelled before map qualification`, (): void => {
      const stop: ReturnType<typeof recoveryCancellation> = recoveryCancellation(phase);
      const result: ReturnType<typeof createRecoveryCameraMap> = createRecoveryCameraMap(
        fixture.input,
        fixture.features,
        charts,
        pairs(40),
        0,
        (at: string): typeof stop | undefined => at === phase ? stop : undefined,
      );
      assert.ok(!result.success && result.value !== null);
      assert.equal(result.errors[0], stop.errors[0]);
      assert.equal(result.value.poses[2], null);
      assert.equal(result.value.maximumReprojectionErrorPx, null);
      if (phase === "camera-qualification") {
        assert.equal(result.value.status, "refused");
        assert.equal(result.value.untriangulatedTracks, 40);
        assert.equal(result.value.landmarks.length, 0);
      } else {
        assert.equal(result.value.status, "seed-only");
        assert.equal(result.value.joint?.observationCount, 120);
        assert.equal(result.value.landmarks.length, 40);
        assert.ok(result.value.landmarks.every(
          (landmark: IAutoMovieRecoveryMapLandmark): boolean =>
            landmark.observations.length === 2,
        ));
      }
    });

  test("registers the generating cameras and points from exact observations", (): void => {
    const result: IAutoMovieRecoveryCameraMapEstimate = create(40);
    assert.deepEqual([result.status, result.refusalReasons], ["accepted-sparse-map", []]);
    result.poses.forEach((pose: IAutoMovieRecoveryMapPose | null, at: number): void =>
      assert.ok(
        pose !== null && near(pose.rotation, fixture.poses[at].rotation, 1e-6) && near(pose.translation, fixture.poses[at].translation, 1e-6),
        `camera ${at}`,
      ),
    );
    assert.equal(result.landmarks.length, 40);
    result.landmarks.forEach((landmark: IAutoMovieRecoveryMapLandmark): void => {
      const identity: number = landmark.observations[0].featureIndex;
      assert.ok(near(landmark.point, fixture.points[identity], 1e-5), `point ${identity}`);
    });
    assert.ok(result.maximumReprojectionErrorPx !== null && result.maximumReprojectionErrorPx <= 1e-6, `${result.maximumReprojectionErrorPx}`);
  });

  test("refuses the map and leaves every track untriangulated when the seed refuses", (): void => {
    const result: IAutoMovieRecoveryCameraMapEstimate = create(7);
    assert.deepEqual([result.status, result.refusalReasons, result.poses, result.landmarks], ["refused", ["seed-refused"], [null, null, null], []]);
    assert.equal(result.seed.success, false);
    assert.equal(result.untriangulatedTracks, result.linkedTracks);
  });
});
