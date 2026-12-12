import { AutoMovieEngineMatrix3 } from "@automovie/engine";
import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapEstimate,
  IAutoMovieRecoveryCameraMapInput,
  IAutoMovieRecoveryCameraPairEstimate,
  IAutoMovieRecoveryCameraPairInput,
  IAutoMovieRecoveryCameraPointTriangulation,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryImageFeaturesExtraction,
  IAutoMovieRecoveryMapJointResult,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryMapProjection,
  IAutoMovieRecoveryResectionConsensus,
  IAutoMovieRecoveryTrackLinkage,
  IAutoMovieRecoveryTrackPair,
  IAutoMovieResult,
} from "@automovie/interface";

import { projectRecoveryMapPoint } from "../camera-calibration/projectRecoveryMapPoint";
import {
  triangulateRecoveryCameraPoint,
} from "../camera-calibration/triangulateRecoveryCameraPoint";
import {
  fitRecoveryResectionConsensus,
} from "../camera-pose-estimation/fitRecoveryResectionConsensus";
import { refineRecoveryCameraMap } from "../camera-sparse-fit/refineRecoveryCameraMap";
import { linkRecoveryCameraTracks } from "../image-descriptors/linkRecoveryCameraTracks";
import { createRecoveryCameraEstimate } from "./createRecoveryCameraEstimate";

/**
 * Initialize a sparse map from three admitted charts and their observed
 * feature pairs. Views zero and one provide the conditional unit-baseline
 * seed. Resection uses only seed-supported landmarks. Returns accepted,
 * seed-only or refused geometry with explicit reasons and fitting
 * diagnostics.
 */
export function createRecoveryCameraMap(
  input: IAutoMovieRecoveryCameraMapInput,
  features: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult[],
  charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
  pairs: readonly IAutoMovieRecoveryTrackPair[],
  descriptorComparisons: number,
  checkpoint: AutoMovieRecoveryBudgetCallback.Progress,
): IAutoMovieResult<IAutoMovieRecoveryCameraMapEstimate, IAutoMovieRecoveryError, IAutoMovieRecoveryCameraMapEstimate | null> {
  const seedInput: IAutoMovieRecoveryCameraPairInput = {
    schema: "automovie-recovery-camera-pair-v1",
    objectId: input.objectId,
    rigidity: input.rigidity,
    cohort: input.cohort,
    views: input.views.slice(0, 2),
    policy: input.seedPolicy,
    budget: input.seedBudget,
  };
  const seeded: ReturnType<typeof createRecoveryCameraEstimate> =
    createRecoveryCameraEstimate(
      seedInput,
      features.slice(0, 2),
      pairs[0]!.forward,
      [charts[0]!, charts[1]!],
      checkpoint,
    );
  if (!seeded.success && seeded.value === null) return { ...seeded, value: null };
  const seed: IAutoMovieRecoveryCameraPairEstimate = seeded.value!;
  const linkage: ReturnType<typeof linkRecoveryCameraTracks> = linkRecoveryCameraTracks(
    features,
    pairs,
    input.budget,
  );
  if (!linkage.success)
    return seeded.success ? linkage : { ...linkage, errors: [...seeded.errors, ...linkage.errors] };
  const linked: IAutoMovieRecoveryTrackLinkage = linkage.value;
  const third: (typeof input.views)[number] = input.views[2]!;
  const result: IAutoMovieRecoveryCameraMapEstimate = {
    schema: "automovie-recovery-camera-map-estimate-v1",
    objectId: input.objectId,
    cohort: input.cohort,
    status: "refused",
    refusalReasons: [],
    sources: [
      ...seed.sources,
      {
        id: third.id,
        sourceSha256: third.sourceSha256,
        pixelProvenance: third.pixelProvenance,
        width: third.width,
        height: third.height,
        camera: {
          ...third.camera,
          focalPx: [...third.camera.focalPx],
          principalPointPx: [...third.camera.principalPointPx],
        },
      },
    ],
    seed,
    policy: { ...input.policy },
    budget: { ...input.budget },
    gauge: "first-camera-unit-seed-baseline",
    metricScale: "unknown",
    poses: [null, null, null],
    landmarks: [],
    featureCounts: features.map(
      (feature: (typeof features)[number]): number => feature.points.length,
    ),
    descriptorComparisons,
    intersectionMatches: linked.intersectionMatches,
    linkedObservations: linked.linkedObservations,
    linkedTracks: linked.components,
    conflictingTracks: linked.conflictingComponents,
    untriangulatedTracks: 0,
    refusedSeedPoints: 0,
    unresolvedSeedPoints: 0,
    nonpositiveSeedPoints: 0,
    lowParallaxSeedPoints: 0,
    reprojectionRefusedSeedPoints: 0,
    resection: null,
    joint: null,
    maximumReprojectionErrorPx: null,
    minimumPointParallaxDegrees: null,
  };
  if (!seeded.success) return { ...seeded, value: result };
  if (seed.pose === null) {
    result.untriangulatedTracks = linked.tracks.length;
    result.refusalReasons.push("seed-refused");
    return { success: true, value: result };
  }
  result.status = "seed-only";
  const firstPose: IAutoMovieRecoveryMapPose = {
    rotation: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    translation: [0, 0, 0],
  };
  const seedPose: IAutoMovieRecoveryMapPose = {
    rotation: seed.pose.rotation.slice(),
    translation: [...seed.pose.translation],
  };
  result.poses = [firstPose, seedPose, null];
  const support: Set<string> = new Set(
    seed.matches
      .filter(
        (match: (typeof seed.matches)[number]): boolean => match.epipolarInlier,
      )
      .map(
        (match: (typeof seed.matches)[number]): string =>
          `${match.firstFeatureIndex}:${match.secondFeatureIndex}`,
      ),
  );
  const candidates: ICreateRecoveryCameraMapCandidate[] = [];
  for (let at: number = 0; at < linked.tracks.length; at++) {
    const polled: ReturnType<typeof checkpoint> = checkpoint("seed-landmarks", at, linked.tracks.length);
    if (polled?.success === false) return { ...polled, value: result };
    const track: (typeof linked.tracks)[number] = linked.tracks[at]!;
    const first: (typeof track.observations)[number] | undefined =
      track.observations.find(
        (observation: (typeof track.observations)[number]): boolean =>
          observation.viewIndex === 0,
      );
    const second: typeof first = track.observations.find(
      (observation: (typeof track.observations)[number]): boolean =>
        observation.viewIndex === 1,
    );
    if (
      !first ||
      !second ||
      !support.has(`${first.featureIndex}:${second.featureIndex}`)
    ) {
      result.untriangulatedTracks++;
      continue;
    }
    const triangulated: IAutoMovieRecoveryCameraPointTriangulation.IResult =
      triangulateRecoveryCameraPoint(
        first.pixel,
        second.pixel,
        charts[0]!,
        charts[1]!,
        seedPose,
        input.policy.minimumDesignSingularRatio,
        input.budget.maxSingularSweeps,
      );
    if (triangulated === null) {
      result.refusedSeedPoints++;
      result.unresolvedSeedPoints++;
      continue;
    }
    const nonpositive: boolean = !triangulated.positiveDepth;
    const lowParallax: boolean =
      (Math.min(
        triangulated.parallaxRadians,
        Math.PI - triangulated.parallaxRadians,
      ) *
        180) /
        Math.PI <
      input.policy.minimumPointParallaxDegrees;
    const pixelRefusal: boolean =
      Math.max(
        triangulated.firstReprojectionPx,
        triangulated.secondReprojectionPx,
      ) > input.policy.maximumReprojectionErrorPx;
    if (nonpositive) result.nonpositiveSeedPoints++;
    if (lowParallax) result.lowParallaxSeedPoints++;
    if (pixelRefusal) result.reprojectionRefusedSeedPoints++;
    if (nonpositive || lowParallax || pixelRefusal) {
      result.refusedSeedPoints++;
      continue;
    }
    const landmark: number = result.landmarks.length;
    result.landmarks.push({
      id: track.id,
      point: [...triangulated.point],
      observations: [first, second].map(
        (observation: typeof first): NonNullable<typeof first> => ({
          ...observation!,
          pixel: [...observation!.pixel],
        }),
      ),
    });
    const target: (typeof track.observations)[number] | undefined =
      track.observations.find(
        (observation: (typeof track.observations)[number]): boolean =>
          observation.viewIndex === 2,
      );
    if (target)
      candidates.push({
        landmark,
        pixel: [...target.pixel],
        featureIndex: target.featureIndex,
      });
  }
  if (candidates.length < input.policy.minimumResectionInliers) {
    result.refusalReasons.push("insufficient-existing-map-observations");
    return { success: true, value: result };
  }
  const resected: ReturnType<typeof fitRecoveryResectionConsensus> =
    fitRecoveryResectionConsensus(
      candidates.map(
        (candidate: (typeof candidates)[number]): [number, number, number] =>
          result.landmarks[candidate.landmark]!.point,
      ),
      candidates.map(
        (candidate: (typeof candidates)[number]): [number, number] =>
          candidate.pixel,
      ),
      charts[2]!.matrix,
      charts[2]!.inverse,
      input.policy,
      input.budget,
      (): AutoMovieRecoveryBudgetCallback.ICheckpointStatus => checkpoint("camera-resection", 0, 1),
    );
  const resection: IAutoMovieRecoveryResectionConsensus = resected.value;
  result.resection = {
    candidates: candidates.length,
    inliers: resection.indices.length,
    trials: resection.trials,
    requiredTrials: resection.requiredTrials,
    localRefinements: resection.localRefinements,
    numericalRefusals: resection.numericalRefusals,
    finalRefits: resection.finalRefits,
    stable: resection.stable,
    converged: resection.refinement?.converged ?? null,
    refusalReasons: resection.refusalReasons.slice(),
  };
  if (!resected.success) return { ...resected, value: result };
  if (resection.pose === null) {
    result.refusalReasons.push(...resection.refusalReasons);
    return { success: true, value: result };
  }
  const joined: IAutoMovieRecoveryMapLandmark[] = result.landmarks.map(
    (
      landmark: IAutoMovieRecoveryMapLandmark,
    ): IAutoMovieRecoveryMapLandmark => ({
      id: landmark.id,
      point: [...landmark.point],
      observations: landmark.observations.map(
        (
          observation: (typeof landmark.observations)[number],
        ): typeof observation => ({
          ...observation,
          pixel: [...observation.pixel],
        }),
      ),
    }),
  );
  for (const index of resection.indices) {
    const candidate: (typeof candidates)[number] = candidates[index]!;
    joined[candidate.landmark]!.observations.push({
      viewIndex: 2,
      featureIndex: candidate.featureIndex,
      pixel: [...candidate.pixel],
    });
  }
  let joint: IAutoMovieRecoveryMapJointResult;
  try {
    const fitted: ReturnType<typeof refineRecoveryCameraMap> = refineRecoveryCameraMap(
      [firstPose, seedPose, resection.pose],
      joined,
      charts.map((chart: (typeof charts)[number]): number[] => chart.matrix),
      input.policy,
      input.budget,
      (): undefined => undefined,
    );
    if (!fitted.success) {
      result.refusalReasons.push(...fitted.errors.map(({ reason }): string => reason));
      return { ...fitted, value: result };
    }
    joint = fitted.value;
  } catch (error: unknown) {
    if (
      !(error instanceof Error) ||
      error.name !== "Error" ||
      !/^(camera-map:|singular-matrix:|matrix3:)/.test(error.message)
    )
      throw error;
    result.refusalReasons.push(`joint-numerical-refusal: ${error.message}`);
    return { success: true, value: result };
  }
  const fitted: ReturnType<typeof checkpoint> = checkpoint("joint-refinement", 1, 1);
  if (fitted?.success === false) return { ...fitted, value: result };
  result.joint = joint.report;
  if (!joint.report.converged)
    result.refusalReasons.push("joint-not-converged");
  const back: number[] = AutoMovieEngineMatrix3.transpose(
    joint.poses[1]!.rotation,
  );
  const cameraCentre: [number, number, number] = AutoMovieEngineMatrix3.apply(
    back,
    joint.poses[1]!.translation.map((value: number): number => -value),
  );
  let maximumError: number = 0,
    minimumAngle: number = Infinity;
  for (const landmark of joint.landmarks) {
    for (const observation of landmark.observations) {
      const projected: IAutoMovieRecoveryMapProjection | null =
        projectRecoveryMapPoint(
          joint.poses[observation.viewIndex]!,
          landmark.point,
          charts[observation.viewIndex]!.matrix,
        );
      if (projected === null) {
        if (!result.refusalReasons.includes("nonpositive-final-depth"))
          result.refusalReasons.push("nonpositive-final-depth");
        continue;
      }
      maximumError = Math.max(
        maximumError,
        Math.hypot(
          projected.pixel[0] - observation.pixel[0],
          projected.pixel[1] - observation.pixel[1],
        ),
      );
    }
    const a: number[] = landmark.point.slice(),
      b: number[] = landmark.point.map(
        (value: number, at: number): number => value - cameraCentre[at]!,
      );
    const normA: number = Math.hypot(...a),
      normB: number = Math.hypot(...b);
    for (let axis: number = 0; axis < 3; axis++) {
      a[axis] = a[axis]! / normA;
      b[axis] = b[axis]! / normB;
    }
    const cross: number = Math.hypot(
      a[1]! * b[2]! - a[2]! * b[1]!,
      a[2]! * b[0]! - a[0]! * b[2]!,
      a[0]! * b[1]! - a[1]! * b[0]!,
    );
    minimumAngle = Math.min(
      minimumAngle,
      (Math.atan2(
        cross,
        Math.abs(
          a.reduce(
            (sum: number, value: number, at: number): number =>
              sum + value * b[at]!,
            0,
          ),
        ),
      ) *
        180) /
        Math.PI,
    );
  }
  result.maximumReprojectionErrorPx =
    maximumError !== Infinity &&
    !result.refusalReasons.includes("nonpositive-final-depth")
      ? maximumError
      : null;
  result.minimumPointParallaxDegrees =
    minimumAngle !== Infinity ? minimumAngle : null;
  if (maximumError > input.policy.maximumReprojectionErrorPx)
    result.refusalReasons.push("final-reprojection-error");
  if (minimumAngle < input.policy.minimumPointParallaxDegrees)
    result.refusalReasons.push("final-point-parallax");
  if (Math.abs(Math.hypot(...joint.poses[1]!.translation) - 1) > 1e-10)
    result.refusalReasons.push("seed-gauge-drift");
  if (result.refusalReasons.length === 0) {
    result.status = "accepted-sparse-map";
    result.poses = joint.poses;
    result.landmarks = joint.landmarks;
  }
  return { success: true, value: result };
}

interface ICreateRecoveryCameraMapCandidate {
  landmark: number;
  pixel: [number, number];
  featureIndex: number;
}
