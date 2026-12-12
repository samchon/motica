import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapPolicy,
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryCheckpointReporting,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoveryFeasibleReportCapacity,
  IAutoMovieRecoveryMapJointFit,
  IAutoMovieRecoveryMapJointResult,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoverySceneCheckpoint,
  IAutoMovieRecoverySceneCheckpointTrace,
  IAutoMovieRecoverySceneGrowth,
  IAutoMovieRecoverySceneLandmark,
  IAutoMovieRecoveryScenePointEvaluation,
  IAutoMovieRecoverySceneWork,
  IAutoMovieRecoveryTrackLinkage,
  IAutoMovieResult,
} from "@automovie/interface";

import { refineRecoveryCameraMap } from "../camera-sparse-fit/refineRecoveryCameraMap";
import { recoveryFinding } from "../operation-results/recoveryFinding";
import { assertRecoverySceneLinearRetention } from "./assertRecoverySceneLinearRetention";
import { evaluateRecoveryScenePoint } from "./evaluateRecoveryScenePoint";
import { growRecoverySceneLandmarks } from "./growRecoverySceneLandmarks";
import {
  prepareRecoveryCheckpointReportCapacity,
} from "./prepareRecoveryCheckpointReportCapacity";
import { spendRecoverySceneWork } from "./spendRecoverySceneWork";

/** Complete a detached candidate scene seeded by active views zero and one. */
export function completeRecoverySceneCheckpoint(
  initialPoses: readonly (IAutoMovieRecoveryMapPose | null)[],
  initialLandmarks: readonly IAutoMovieRecoveryMapLandmark[],
  tracks: IAutoMovieRecoveryTrackLinkage["tracks"],
  charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
  policy: IAutoMovieRecoveryCameraMapPolicy,
  budget: IAutoMovieRecoveryCameraSceneBudget,
  work: IAutoMovieRecoverySceneWork,
  checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
  onProposal:
    | AutoMovieRecoveryBudgetCallback.Proposal
    | undefined = (): undefined => undefined,
  onTrace?:
    | ((trace: IAutoMovieRecoverySceneCheckpointTrace) => void)
    | undefined,
  feasible?: IAutoMovieRecoveryFeasibleJointOptions | undefined,
  reportCapacity?: IAutoMovieRecoveryFeasibleReportCapacity | undefined,
): IAutoMovieResult<
  IAutoMovieRecoverySceneCheckpoint,
  IAutoMovieRecoveryError,
  IAutoMovieRecoverySceneCheckpoint | null
> {
  let poses: (IAutoMovieRecoveryMapPose | null)[] = initialPoses.map(
    (
      pose: IAutoMovieRecoveryMapPose | null,
    ): IAutoMovieRecoveryMapPose | null =>
      pose === null
        ? null
        : {
            rotation: pose.rotation.slice(),
            translation: [...pose.translation],
          },
  );
  const active: number[] = poses.flatMap(
    (pose: IAutoMovieRecoveryMapPose | null, at: number): number[] =>
      pose === null ? [] : [at],
  );
  const indices: Map<number, number> = new Map(
    active.map((view: number, at: number): [number, number] => [view, at]),
  );
  if (active[0] !== 0 || active[1] !== 1)
    throw new Error("camera-scene: explicit seed must anchor active component");
  const admission: ReturnType<typeof prepareRecoveryCheckpointReportCapacity> | undefined =
    feasible === undefined || reportCapacity !== undefined
      ? undefined
      : prepareRecoveryCheckpointReportCapacity(
          poses[0]!,
          budget,
          feasible,
          work,
        );
  if (admission?.success === false) return admission;
  const prepared: IAutoMovieRecoveryCheckpointReporting | undefined = admission?.value;
  const method: IAutoMovieRecoveryFeasibleJointOptions | undefined =
    prepared?.feasible ?? feasible;
  const reporting: IAutoMovieRecoveryFeasibleReportCapacity | undefined =
    method === undefined ? undefined : (reportCapacity ?? prepared!.reporting);
  const execution: IAutoMovieRecoveryCameraSceneBudget =
    reporting === undefined || reportCapacity !== undefined
      ? budget
      : {
          ...budget,
          maxResidentLinearEntries: reporting.sceneEntries,
        };
  const grown: ReturnType<typeof growRecoverySceneLandmarks> = growRecoverySceneLandmarks(
    tracks,
    initialLandmarks,
    poses,
    charts,
    policy,
    execution,
    work,
    checkpoint,
  );
  if (!grown.success) return grown;
  let proposal: IAutoMovieRecoverySceneGrowth = grown.value;
  let lastJoint: IAutoMovieRecoveryMapJointFit | null = null;
  let pass: number = 0;
  function refuse(
    errors: readonly IAutoMovieRecoveryError[],
    count: number,
  ): IAutoMovieResult.IFailure<IAutoMovieRecoverySceneCheckpoint, IAutoMovieRecoveryError> {
    return {
      success: false,
      errors,
      value: {
        accepted: false,
        reasons: errors.map(({ reason }): string => reason),
        poses: [],
        landmarks: [],
        joint: lastJoint,
        proposedLandmarks: proposal.landmarks.length,
        proposedObservations: count,
        maximumReprojectionErrorPx: null,
        minimumPointParallaxDegrees: null,
      },
    };
  }
  while (true) {
    const polled: ReturnType<typeof checkpoint> = checkpoint();
    if (polled?.success === false) return polled;
    const count: number = proposal.landmarks.reduce(
      (sum: number, landmark: IAutoMovieRecoveryMapLandmark): number =>
        sum + landmark.observations.length,
      0,
    );
    const proposed: ReturnType<typeof onProposal> = onProposal(proposal.landmarks.length, count, lastJoint);
    if (proposed?.success === false) return refuse(proposed.errors, count);
    const capacity: ReturnType<typeof assertRecoverySceneLinearRetention> = assertRecoverySceneLinearRetention(
      execution,
      active.length,
      count,
      proposal.landmarks.length,
    );
    if (!capacity.success) return refuse(capacity.errors, count);
    const charged: ReturnType<typeof spendRecoverySceneWork> = spendRecoverySceneWork(work, execution, "jointFits", 1);
    if (!charged.success) return refuse(charged.errors, count);
    const compact: IAutoMovieRecoveryMapLandmark[] = proposal.landmarks.map(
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
            viewIndex: indices.get(observation.viewIndex)!,
          }),
        ),
      }),
    );
    onTrace?.(
      structuredClone({
        phase: "before-joint",
        pass,
        activeViews: active,
        poses: active.map(
          (view: number): IAutoMovieRecoveryMapPose => poses[view]!,
        ),
        landmarks: compact,
        joint: null,
      }),
    );
    const fit: ReturnType<typeof refineRecoveryCameraMap> = refineRecoveryCameraMap(
      active.map((view: number): IAutoMovieRecoveryMapPose => poses[view]!),
      compact,
      active.map((view: number): number[] => charts[view]!.matrix),
      policy,
      execution,
      (): ReturnType<typeof checkpoint> => {
        const iteration: ReturnType<typeof spendRecoverySceneWork> =
          spendRecoverySceneWork(work, execution, "jointIterationAttempts", 1);
        return iteration.success ? checkpoint() : iteration;
      },
      (amount: number): ReturnType<typeof spendRecoverySceneWork> =>
        spendRecoverySceneWork(work, execution, "linearWork", amount),
      method,
      reporting,
    );
    if (!fit.success) return refuse(fit.errors, count);
    const refined: IAutoMovieRecoveryMapJointResult = fit.value;
    lastJoint = refined.report;
    onTrace?.(
      structuredClone({
        phase: "after-joint",
        pass,
        activeViews: active,
        poses: refined.poses,
        landmarks: refined.landmarks,
        joint: lastJoint,
      }),
    );
    const reported: ReturnType<typeof onProposal> = onProposal(proposal.landmarks.length, count, lastJoint);
    if (reported?.success === false) return refuse(reported.errors, count);
    const nextPoses: (IAutoMovieRecoveryMapPose | null)[] = poses.map(
      (): null => null,
    );
    active.forEach((view: number, at: number): void => {
      nextPoses[view] = refined.poses[at]!;
    });
    const reasons: Set<string> = new Set();
    if (!lastJoint.converged) reasons.add("joint-not-converged");
    if (Math.abs(Math.hypot(...nextPoses[1]!.translation) - 1) > 1e-10)
      reasons.add("seed-gauge-drift");
    let maximumReprojectionErrorPx: number = 0,
      minimumPointParallaxDegrees: number = Infinity;
    const landmarks: IAutoMovieRecoverySceneLandmark[] = [];
    for (const landmark of refined.landmarks) {
      const observations: IAutoMovieRecoveryMapObservation[] =
        landmark.observations.map(
          (
            observation: IAutoMovieRecoveryMapObservation,
          ): IAutoMovieRecoveryMapObservation => ({
            ...observation,
            pixel: [...observation.pixel],
            viewIndex: active[observation.viewIndex]!,
          }),
        );
      const measured: IAutoMovieRecoveryScenePointEvaluation =
        evaluateRecoveryScenePoint(
          landmark.point,
          observations,
          nextPoses,
          charts,
          policy,
        );
      measured.reasons.forEach((reason: string): void => {
        reasons.add(reason);
      });
      if (
        !measured.accepted ||
        measured.supportingViews === null ||
        measured.acuteParallaxDegrees === null ||
        measured.maximumReprojectionPx === null
      )
        continue;
      maximumReprojectionErrorPx = Math.max(
        maximumReprojectionErrorPx,
        measured.maximumReprojectionPx,
      );
      minimumPointParallaxDegrees = Math.min(
        minimumPointParallaxDegrees,
        measured.acuteParallaxDegrees,
      );
      landmarks.push({
        id: landmark.id,
        point: [...landmark.point],
        observations,
        supportingViews: measured.supportingViews,
        acuteParallaxDegrees: measured.acuteParallaxDegrees,
      });
    }
    if (landmarks.length !== refined.landmarks.length)
      reasons.add("final-point-qualification");
    if (reasons.size > 0)
      return refuse(
        [...reasons].map((reason: string): IAutoMovieRecoveryError =>
          recoveryFinding("scene-checkpoint", "refused", reason),
        ),
        count,
      );
    const extended: ReturnType<typeof growRecoverySceneLandmarks> = growRecoverySceneLandmarks(
      tracks,
      landmarks,
      nextPoses,
      charts,
      policy,
      execution,
      work,
      checkpoint,
    );
    if (!extended.success) return refuse(extended.errors, count);
    const completed: IAutoMovieRecoverySceneGrowth = extended.value;
    if (completed.addedLandmarks === 0 && completed.addedObservations === 0)
      return {
        success: true,
        value: {
          accepted: true,
          reasons: [],
          poses: nextPoses,
          landmarks,
          joint: lastJoint,
          proposedLandmarks: landmarks.length,
          proposedObservations: count,
          maximumReprojectionErrorPx,
          minimumPointParallaxDegrees,
        },
      };
    poses = nextPoses;
    proposal = completed;
    pass++;
  }
}
