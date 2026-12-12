import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraPairEstimate,
  IAutoMovieRecoveryCameraSceneEstimate,
  IAutoMovieRecoveryCameraSceneInput,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoveryImageFeaturesExtraction,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryResectionConsensus,
  IAutoMovieRecoverySceneAttempt,
  IAutoMovieRecoverySceneCandidate,
  IAutoMovieRecoverySceneCheckpoint,
  IAutoMovieRecoverySceneFeasibleRouting,
  IAutoMovieRecoverySceneQueue,
  IAutoMovieRecoverySceneWork,
  IAutoMovieRecoveryTrackLinkage,
  IAutoMovieRecoveryTrackPair,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  fitRecoveryResectionConsensus,
} from "../camera-pose-estimation/fitRecoveryResectionConsensus";
import {
  assertRecoverySceneLinearRetention,
} from "../camera-scene/assertRecoverySceneLinearRetention";
import { collectRecoverySceneSupport } from "../camera-scene/collectRecoverySceneSupport";
import {
  completeRecoverySceneCheckpoint,
} from "../camera-scene/completeRecoverySceneCheckpoint";
import {
  createRecoverySceneSeedReportObserver,
} from "../camera-scene/createRecoverySceneSeedReportObserver";
import {
  describeRecoverySceneRegistration,
} from "../camera-scene/describeRecoverySceneRegistration";
import {
  prepareRecoverySceneFeasibleRouting,
} from "../camera-scene/prepareRecoverySceneFeasibleRouting";
import {
  prepareRecoverySceneReportCapacity,
} from "../camera-scene/prepareRecoverySceneReportCapacity";
import { spendRecoverySceneWork } from "../camera-scene/spendRecoverySceneWork";
import {
  initializeRecoverySceneSeed,
} from "../camera-tracks/initializeRecoverySceneSeed";
import { linkRecoveryCameraTracks } from "../image-descriptors/linkRecoveryCameraTracks";

/** Grow one sparse component from globally linked calibrated observations. */
export function createRecoveryCameraScene(
  input: IAutoMovieRecoveryCameraSceneInput,
  features: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult[],
  charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
  pairs: readonly IAutoMovieRecoveryTrackPair[],
  descriptorComparisons: number,
  checkpoint: AutoMovieRecoveryBudgetCallback.Progress,
  feasible?: IAutoMovieRecoveryFeasibleJointOptions | undefined,
): IAutoMovieResult<
  IAutoMovieRecoveryCameraSceneEstimate,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryCameraSceneEstimate | null
> {
  // An absent request keeps the original post-seed ledger allocation. An
  // explicit request owns the same single ledger before its setup charge.
  const routingWork: IAutoMovieRecoverySceneWork | null =
    feasible === undefined
      ? null
      : {
          cameraAttempts: 0,
          resectionTrials: 0,
          triangulations: 0,
          triangulationRefusals: 0,
          jointFits: 0,
          jointIterationAttempts: 0,
          linearWork: 0,
        };
  const routed: ReturnType<typeof prepareRecoverySceneFeasibleRouting> | null =
    routingWork === null
      ? null
      : prepareRecoverySceneFeasibleRouting(
          input.budget,
          feasible!,
          routingWork,
        );
  if (routed?.success === false) return routed;
  let routing: IAutoMovieRecoverySceneFeasibleRouting | null = routed?.value ?? null;
  let callbackFailed: boolean = false;
  const notify: AutoMovieRecoveryBudgetCallback.Progress =
    (phase: string, completed: number, total: number): AutoMovieRecoveryBudgetCallback.ICheckpointStatus => {
      if (routing !== null) {
          const charged: ReturnType<typeof spendRecoverySceneWork> = spendRecoverySceneWork(
            routingWork!,
            routing.execution,
            "linearWork",
            32,
          );
          if (!charged.success) return charged;
      }
      try {
        return checkpoint(phase, completed, total);
      } catch (error: unknown) {
        callbackFailed = true;
        throw error;
      }
    };
  const linkage: ReturnType<typeof linkRecoveryCameraTracks> = linkRecoveryCameraTracks(
    features,
    pairs,
    routing?.execution ?? input.budget,
  );
  if (!linkage.success) return linkage;
  const linked: IAutoMovieRecoveryTrackLinkage = linkage.value;
  const trackById: Map<number, (typeof linked.tracks)[number]> = new Map(
    linked.tracks.map(
      (
        track: (typeof linked.tracks)[number],
      ): [number, (typeof linked.tracks)[number]] => [track.id, track],
    ),
  );
  const seeded: ReturnType<typeof initializeRecoverySceneSeed> =
    initializeRecoverySceneSeed(
      input,
      features,
      charts,
      pairs,
      linked.tracks,
      checkpoint,
    );
  if (!seeded.success && seeded.value === null) return { ...seeded, value: null };
  const seed: IAutoMovieRecoveryCameraPairEstimate = seeded.value!;
  const result: IAutoMovieRecoveryCameraSceneEstimate = {
    schema: "automovie-recovery-camera-scene-estimate-v1",
    objectId: input.objectId,
    cohort: input.cohort,
    status: "refused",
    stopReason: "seed-refused",
    refusalReasons: [],
    sources: input.views.map(
      (
        view: (typeof input.views)[number],
      ): IAutoMovieRecoveryCameraSceneEstimate["sources"][number] => ({
        id: view.id,
        sourceSha256: view.sourceSha256,
        pixelProvenance: view.pixelProvenance,
        width: view.width,
        height: view.height,
        camera: {
          ...view.camera,
          focalPx: [...view.camera.focalPx],
          principalPointPx: [...view.camera.principalPointPx],
        },
      }),
    ),
    seed,
    policy: { ...input.policy },
    budget: routing?.declared ?? { ...input.budget },
    gauge: "first-camera-unit-seed-baseline",
    metricScale: "unknown",
    poses: input.views.map((): null => null),
    registeredViews: [],
    unregisteredViews: input.views.map((_: unknown, at: number): number => at),
    registration: [],
    revision: 0,
    landmarks: [],
    featureCounts: features.map(
      (feature: (typeof features)[number]): number => feature.points.length,
    ),
    descriptorComparisons,
    intersectionMatches: linked.intersectionMatches,
    linkedTracks: linked.components,
    conflictingTracks: linked.conflictingComponents,
    untriangulatedTracks: linked.tracks.length,
    attempts: [],
    work: routingWork ?? {
      cameraAttempts: 0,
      resectionTrials: 0,
      triangulations: 0,
      triangulationRefusals: 0,
      jointFits: 0,
      jointIterationAttempts: 0,
      linearWork: 0,
    },
    joint: null,
    maximumReprojectionErrorPx: null,
    minimumPointParallaxDegrees: null,
  };
  function numerical(error: unknown): boolean {
    return (
      error instanceof Error &&
      error.name === "Error" &&
      /^(camera-map:|singular-matrix:|matrix3:|qr-design:)/.test(error.message)
    );
  }
  let support: IAutoMovieRecoverySceneCandidate[][] =
    collectRecoverySceneSupport(
      result.landmarks,
      trackById,
      input.views.length,
    );
  function publish(): IAutoMovieRecoveryCameraSceneEstimate {
    result.registration = describeRecoverySceneRegistration(result, support);
    return result;
  }
  function finish(): IAutoMovieResult.ISuccess<IAutoMovieRecoveryCameraSceneEstimate, IAutoMovieRecoveryError> {
    return { success: true, value: publish() };
  }
  function budgetRefusal(
    errors: readonly IAutoMovieRecoveryError[],
    attempt?: IAutoMovieRecoverySceneAttempt,
  ): IAutoMovieResult.IFailure<IAutoMovieRecoveryCameraSceneEstimate, IAutoMovieRecoveryError> {
    if (errors.some(({ kind }): boolean => kind === "cancelled"))
      return { success: false, value: publish(), errors };
    const reasons: string[] = errors.map(({ reason }): string => reason);
    if (attempt !== undefined) {
      attempt.outcome = "budget-exhausted";
      attempt.errors = errors;
      attempt.reasons = reasons;
    }
    result.stopReason = "budget-exhausted";
    result.errors = errors;
    result.refusalReasons.push(...reasons);
    return { success: false, value: publish(), errors };
  }
  function commit(proposal: IAutoMovieRecoverySceneCheckpoint): void {
    result.poses = proposal.poses;
    result.landmarks = proposal.landmarks;
    result.joint = proposal.joint;
    result.maximumReprojectionErrorPx = proposal.maximumReprojectionErrorPx;
    result.minimumPointParallaxDegrees = proposal.minimumPointParallaxDegrees;
    result.registeredViews = result.poses.flatMap(
      (pose: IAutoMovieRecoveryMapPose | null, at: number): number[] =>
        pose === null ? [] : [at],
    );
    result.unregisteredViews = result.poses.flatMap(
      (pose: IAutoMovieRecoveryMapPose | null, at: number): number[] =>
        pose === null ? [at] : [],
    );
    result.untriangulatedTracks =
      linked.tracks.length - result.landmarks.length;
    result.status =
      result.registeredViews.length > 2
        ? "accepted-sparse-component"
        : "seed-only";
    support = collectRecoverySceneSupport(
      result.landmarks,
      trackById,
      input.views.length,
    );
  }
  if (!seeded.success) return { ...seeded, value: publish() };
  if (seed.pose === null) {
    result.refusalReasons.push("seed-pair-refused");
    return finish();
  }
  const initialPoses: (IAutoMovieRecoveryMapPose | null)[] = input.views.map(
    (): null => null,
  );
  initialPoses[0] = {
    rotation: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    translation: [0, 0, 0],
  };
  initialPoses[1] = {
    rotation: seed.pose.rotation.slice(),
    translation: [...seed.pose.translation],
  };
  try {
    if (routing !== null) {
      const reserved: ReturnType<typeof prepareRecoverySceneReportCapacity> =
        prepareRecoverySceneReportCapacity(routing, result.work);
      if (!reserved.success) {
        if (reserved.errors.some(({ kind }): boolean => kind === "scene-budget"))
          return budgetRefusal(reserved.errors);
        result.errors = reserved.errors;
        result.refusalReasons.push(...reserved.errors.map(({ reason }): string => reason));
        return finish();
      }
      routing = reserved.value;
    }
    const observer: ReturnType<typeof createRecoverySceneSeedReportObserver> =
      createRecoverySceneSeedReportObserver(
        result,
        result.work,
        routing?.execution ?? input.budget,
      );
    if (!observer.success) return budgetRefusal(observer.errors);
    const initial: ReturnType<typeof completeRecoverySceneCheckpoint> =
      completeRecoverySceneCheckpoint(
        initialPoses,
        [],
        linked.tracks,
        charts,
        input.policy,
        routing?.execution ?? input.budget,
        result.work,
        (): ReturnType<typeof notify> => notify("scene-seed-component", 0, 1),
        observer.value,
        undefined,
        routing?.feasible,
        routing?.reporting,
      );
    if (!initial.success) {
      if (initial.errors.some(({ kind }): boolean => kind === "cancelled"))
        return { ...initial, value: publish() };
      if (initial.errors.some(({ kind }): boolean => kind === "scene-budget"))
        return budgetRefusal(initial.errors);
      result.errors = initial.errors;
      result.refusalReasons.push(...initial.errors.map(({ reason }): string => reason));
      return finish();
    }
    delete result.refusedSeedJoint;
    commit(initial.value);
  } catch (error: unknown) {
    if (callbackFailed) throw error;
    if (!numerical(error)) throw error;
    result.refusalReasons.push(
      error instanceof Error ? error.message : String(error),
    );
    return finish();
  }
  while (result.unregisteredViews.length > 0) {
    const queue: IAutoMovieRecoverySceneQueue[] = result.unregisteredViews
      .map(
        (view: number): IAutoMovieRecoverySceneQueue => ({
          view,
          candidates: support[view]!,
        }),
      )
      .filter(
        (item: IAutoMovieRecoverySceneQueue): boolean =>
          item.candidates.length >= input.policy.minimumResectionInliers,
      )
      .sort(
        (
          a: IAutoMovieRecoverySceneQueue,
          b: IAutoMovieRecoverySceneQueue,
        ): number =>
          b.candidates.length - a.candidates.length ||
          (input.views[a.view]!.id < input.views[b.view]!.id
            ? -1
            : input.views[a.view]!.id > input.views[b.view]!.id
              ? 1
              : 0),
      );
    let grew: boolean = false;
    for (const item of queue) {
      const polled: ReturnType<typeof checkpoint> = checkpoint(
        "scene-camera-attempt",
        result.registeredViews.length,
        input.views.length,
      );
      if (polled?.success === false) return { ...polled, value: publish() };
      const attempt: IAutoMovieRecoverySceneAttempt = {
        viewIndex: item.view,
        revision: result.revision,
        candidates: item.candidates.length,
        outcome: "resection-refused",
        reasons: [],
        resection: null,
        joint: null,
        proposedLandmarks: null,
        proposedObservations: null,
      };
      try {
        const started: ReturnType<typeof spendRecoverySceneWork> = spendRecoverySceneWork(
          result.work,
          routing?.execution ?? input.budget,
          "cameraAttempts",
          1,
        );
        if (!started.success) return budgetRefusal(started.errors, attempt);
        result.attempts.push(attempt);
        // Normalized twelve-column DLT, its factors and six-coordinate
        // resection scratch are bounded before candidate coordinate arrays.
        const retained: ReturnType<typeof assertRecoverySceneLinearRetention> = assertRecoverySceneLinearRetention(
          routing?.execution ?? input.budget,
          result.registeredViews.length,
          result.landmarks.reduce(
            (
              sum: number,
              landmark: (typeof result.landmarks)[number],
            ): number => sum + landmark.observations.length,
            0,
          ),
          result.landmarks.length,
          128 * item.candidates.length + 2048,
        );
        if (!retained.success) return budgetRefusal(retained.errors, attempt);
        const resected: ReturnType<typeof fitRecoveryResectionConsensus> =
          fitRecoveryResectionConsensus(
            item.candidates.map(
              (
                candidate: (typeof item.candidates)[number],
              ): [number, number, number] =>
                result.landmarks[candidate.landmark]!.point,
            ),
            item.candidates.map(
              (candidate: (typeof item.candidates)[number]): [number, number] =>
                candidate.observation.pixel,
            ),
            charts[item.view]!.matrix,
            charts[item.view]!.inverse,
            input.policy,
            routing?.execution ?? input.budget,
            (): ReturnType<typeof notify> =>
              notify(
                "scene-resection",
                result.work.resectionTrials,
                (routing?.execution ?? input.budget).maxTotalResectionTrials,
              ),
            (): ReturnType<typeof spendRecoverySceneWork> =>
              spendRecoverySceneWork(
                result.work,
                routing?.execution ?? input.budget,
                "resectionTrials",
                1,
              ),
          );
        const resection: IAutoMovieRecoveryResectionConsensus = resected.value;
        attempt.resection = {
          candidates: item.candidates.length,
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
        if (!resected.success) return budgetRefusal(resected.errors, attempt);
        if (resection.pose === null) {
          attempt.reasons = resection.refusalReasons.slice();
          continue;
        }
        const proposedPoses: (IAutoMovieRecoveryMapPose | null)[] =
          result.poses.slice();
        proposedPoses[item.view] = resection.pose;
        attempt.outcome = "joint-refused";
        const checkpointResult: ReturnType<typeof completeRecoverySceneCheckpoint> =
          completeRecoverySceneCheckpoint(
            proposedPoses,
            result.landmarks,
            linked.tracks,
            charts,
            input.policy,
            routing?.execution ?? input.budget,
            result.work,
            (): ReturnType<typeof notify> =>
              notify(
                "scene-joint-component",
                result.registeredViews.length,
                input.views.length,
              ),
            (
              points: number,
              observations: number,
              report: IAutoMovieRecoverySceneAttempt["joint"],
            ): undefined => {
              attempt.proposedLandmarks = points;
              attempt.proposedObservations = observations;
              attempt.joint = report;
              return undefined;
            },
            undefined,
            routing?.feasible,
            routing?.reporting,
          );
        const proposal: IAutoMovieRecoverySceneCheckpoint | null = checkpointResult.value;
        if (proposal !== null) {
          attempt.joint = proposal.joint;
          attempt.proposedLandmarks = proposal.proposedLandmarks;
          attempt.proposedObservations = proposal.proposedObservations;
        }
        if (!checkpointResult.success) {
          if (checkpointResult.errors.some(({ kind }): boolean => kind === "cancelled"))
            return { ...checkpointResult, value: publish() };
          if (checkpointResult.errors.some(({ kind }): boolean => kind === "scene-budget"))
            return budgetRefusal(checkpointResult.errors, attempt);
          attempt.errors = checkpointResult.errors;
          attempt.reasons = checkpointResult.errors.map(({ reason }): string => reason);
          continue;
        }
        commit(checkpointResult.value);
        result.revision++;
        attempt.outcome = "accepted";
        grew = true;
        break;
      } catch (error: unknown) {
        if (callbackFailed) throw error;
        if (!numerical(error)) throw error;
        attempt.reasons.push(
          error instanceof Error ? error.message : String(error),
        );
      }
    }
    if (!grew) break;
  }
  result.stopReason =
    result.unregisteredViews.length === 0
      ? "all-registered"
      : "no-qualified-growth";
  if (result.stopReason === "no-qualified-growth")
    result.refusalReasons.push("no-further-qualified-camera-transaction");
  return finish();
}
