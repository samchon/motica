import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapPolicy,
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryMapProjection,
  IAutoMovieRecoverySceneGrowth,
  IAutoMovieRecoverySceneTriangulation,
  IAutoMovieRecoverySceneWork,
  IAutoMovieRecoveryTrackLinkage,
  IAutoMovieResult,
} from "@automovie/interface";

import { projectRecoveryMapPoint } from "../camera-calibration/projectRecoveryMapPoint";
import {
  triangulateRecoverySceneTrack,
} from "../camera-tracks/triangulateRecoverySceneTrack";
import { assertRecoverySceneLinearRetention } from "./assertRecoverySceneLinearRetention";
import { spendRecoverySceneWork } from "./spendRecoverySceneWork";

/** Propose new landmarks and observations from the supplied registered poses. */
export function growRecoverySceneLandmarks(
  tracks: IAutoMovieRecoveryTrackLinkage["tracks"],
  initial: readonly IAutoMovieRecoveryMapLandmark[],
  poses: readonly (IAutoMovieRecoveryMapPose | null)[],
  charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
  policy: IAutoMovieRecoveryCameraMapPolicy,
  budget: IAutoMovieRecoveryCameraSceneBudget,
  work: IAutoMovieRecoverySceneWork,
  checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
): IAutoMovieResult<IAutoMovieRecoverySceneGrowth, IAutoMovieRecoveryError.IInterruption, null> {
  const activeCount: number = poses.reduce(
    (sum: number, pose: IAutoMovieRecoveryMapPose | null): number =>
      sum + (pose === null ? 0 : 1),
    0,
  );
  let observationCount: number = initial.reduce(
    (sum: number, landmark: IAutoMovieRecoveryMapLandmark): number =>
      sum + landmark.observations.length,
    0,
  );
  const initialCapacity: ReturnType<typeof assertRecoverySceneLinearRetention> = assertRecoverySceneLinearRetention(
    budget,
    activeCount,
    observationCount,
    initial.length,
  );
  if (!initialCapacity.success) return initialCapacity;
  const landmarks: IAutoMovieRecoveryMapLandmark[] = initial.map(
    (
      landmark: IAutoMovieRecoveryMapLandmark,
    ): IAutoMovieRecoveryMapLandmark => ({
      id: landmark.id,
      point: [...landmark.point],
      observations: landmark.observations.map(
        (
          observation: IAutoMovieRecoveryMapObservation,
        ): IAutoMovieRecoveryMapObservation => ({
          ...observation,
          pixel: [...observation.pixel],
        }),
      ),
    }),
  );
  const byId: Map<number, IAutoMovieRecoveryMapLandmark> = new Map(
    landmarks.map(
      (
        landmark: IAutoMovieRecoveryMapLandmark,
      ): [number, IAutoMovieRecoveryMapLandmark] => [landmark.id, landmark],
    ),
  );
  if (byId.size !== landmarks.length)
    throw new Error("camera-scene: duplicate accepted track identity");
  let addedLandmarks: number = 0,
    addedObservations: number = 0;
  for (const track of tracks) {
    const polled: ReturnType<typeof checkpoint> = checkpoint();
    if (polled?.success === false) return polled;
    const observations: IAutoMovieRecoveryMapObservation[] =
      track.observations.filter(
        (observation: IAutoMovieRecoveryMapObservation): boolean =>
          poses[observation.viewIndex] !== null,
      );
    const existing: IAutoMovieRecoveryMapLandmark | undefined = byId.get(
      track.id,
    );
    if (existing) {
      const retained: Set<number> = new Set(
        existing.observations.map(
          (observation: IAutoMovieRecoveryMapObservation): number =>
            observation.viewIndex,
        ),
      );
      for (const observation of observations) {
        if (retained.has(observation.viewIndex)) continue;
        const projected: IAutoMovieRecoveryMapProjection | null =
          projectRecoveryMapPoint(
            poses[observation.viewIndex]!,
            existing.point,
            charts[observation.viewIndex]!.matrix,
          );
        if (
          projected !== null &&
          Math.hypot(
            projected.pixel[0] - observation.pixel[0],
            projected.pixel[1] - observation.pixel[1],
          ) <= policy.maximumReprojectionErrorPx
        ) {
          const capacity: ReturnType<typeof assertRecoverySceneLinearRetention> = assertRecoverySceneLinearRetention(
            budget,
            activeCount,
            observationCount + 1,
            landmarks.length,
          );
          if (!capacity.success) return capacity;
          existing.observations.push({
            ...observation,
            pixel: [...observation.pixel],
          });
          retained.add(observation.viewIndex);
          addedObservations++;
          observationCount++;
        }
      }
      continue;
    }
    if (observations.length < 2) continue;
    // Original rows, rotated/left columns, right bases and point/ray scratch
    // require fewer than 64k+128 scalar slots for this four-column design.
    const scratch: ReturnType<typeof assertRecoverySceneLinearRetention> = assertRecoverySceneLinearRetention(
      budget,
      activeCount,
      observationCount,
      landmarks.length,
      64 * observations.length + 128,
    );
    if (!scratch.success) return scratch;
    const triangulation: ReturnType<typeof spendRecoverySceneWork> =
      spendRecoverySceneWork(work, budget, "triangulations", 1);
    if (!triangulation.success) return triangulation;
    const charged: ReturnType<typeof spendRecoverySceneWork> = spendRecoverySceneWork(
      work,
      budget,
      "linearWork",
      (2 * observations.length + 4) * 16 * (budget.maxSingularSweeps + 1) +
        observations.length * observations.length,
    );
    if (!charged.success) return charged;
    const candidate: IAutoMovieRecoverySceneTriangulation =
      triangulateRecoverySceneTrack(
        observations,
        poses,
        charts,
        policy,
        budget,
      );
    if (candidate.point === null) {
      work.triangulationRefusals++;
      continue;
    }
    const capacity: ReturnType<typeof assertRecoverySceneLinearRetention> = assertRecoverySceneLinearRetention(
      budget,
      activeCount,
      observationCount + observations.length,
      landmarks.length + 1,
    );
    if (!capacity.success) return capacity;
    const landmark: IAutoMovieRecoveryMapLandmark = {
      id: track.id,
      point: candidate.point,
      observations: observations.map(
        (
          observation: IAutoMovieRecoveryMapObservation,
        ): IAutoMovieRecoveryMapObservation => ({
          ...observation,
          pixel: [...observation.pixel],
        }),
      ),
    };
    landmarks.push(landmark);
    byId.set(track.id, landmark);
    addedLandmarks++;
    addedObservations += observations.length;
    observationCount += observations.length;
  }
  const count: number = landmarks.reduce(
    (sum: number, landmark: IAutoMovieRecoveryMapLandmark): number =>
      sum + landmark.observations.length,
    0,
  );
  if (landmarks.length > budget.maxTracks || count > budget.maxObservations)
    throw new Error(
      "camera-scene: proposed retained support exceeds admitted limits",
    );
  return { success: true, value: { landmarks, addedLandmarks, addedObservations } };
}
