import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryCameraMapPolicy,
  IAutoMovieRecoveryCurvatureAdmission,
  IAutoMovieRecoveryCurvatureReport,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleFit,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoveryFeasibleMapLinearization,
  IAutoMovieRecoveryFeasibleMapReporting,
  IAutoMovieRecoveryFeasibleModel,
  IAutoMovieRecoveryFeasibleProblem,
  IAutoMovieRecoveryFeasibleReportCapacity,
  IAutoMovieRecoveryMapCurvatureBlocks,
  IAutoMovieRecoveryMapCurvatureFit,
  IAutoMovieRecoveryMapJointBlock,
  IAutoMovieRecoveryMapJointResult,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapMetricFit,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryMapProjection,
  IAutoMovieRecoveryMapState,
  IAutoMovieRecoveryRegularizationReport,
  IAutoMovieRecoveryScenePointEvaluation,
  IAutoMovieRecoveryUntiltedEstimate,
  IAutoMovieResult,
} from "@automovie/interface";

import { createRecoveryMapTangent } from "../camera-calibration/createRecoveryMapTangent";
import { projectRecoveryMapPoint } from "../camera-calibration/projectRecoveryMapPoint";
import { stepRecoveryMapPose } from "../camera-calibration/stepRecoveryMapPose";
import { stepRecoveryMapSeedPose } from "../camera-calibration/stepRecoveryMapSeedPose";
import {
  copyRecoveryUntiltedEstimate,
} from "../camera-constraints/copyRecoveryUntiltedEstimate";
import {
  createRecoveryFeasibleDiagnostics,
} from "../camera-constraints/createRecoveryFeasibleDiagnostics";
import {
  predictRecoveryMapDecrease,
} from "../camera-constraints/predictRecoveryMapDecrease";
import {
  prepareRecoveryFeasibleMapReporting,
} from "../camera-constraints/prepareRecoveryFeasibleMapReporting";
import {
  refineRecoveryFeasibleState,
} from "../camera-constraints/refineRecoveryFeasibleState";
import { evaluateRecoveryScenePoint } from "../camera-scene/evaluateRecoveryScenePoint";
import { admitRecoveryMapCurvature } from "./admitRecoveryMapCurvature";
import { assembleRecoveryMapCurvature } from "./assembleRecoveryMapCurvature";
import { factorRecoveryMapCurvature } from "./factorRecoveryMapCurvature";
import { factorRecoveryMapMetric } from "./factorRecoveryMapMetric";
import { linearizeRecoveryFeasibleMap } from "./linearizeRecoveryFeasibleMap";
import { updateRecoveryRegularization } from "./updateRecoveryRegularization";

/**
 * Refine an admitted sparse map under hard pixel-error limits and the
 * original robust objective.
 */
export function refineRecoveryCameraMapFeasible(
  initialPoses: readonly IAutoMovieRecoveryMapPose[],
  initialLandmarks: readonly IAutoMovieRecoveryMapLandmark[],
  intrinsics: readonly (readonly number[])[],
  policy: IAutoMovieRecoveryCameraMapPolicy,
  budget: IAutoMovieRecoveryCameraMapBudget,
  options: IAutoMovieRecoveryFeasibleJointOptions,
  checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
  charge: AutoMovieRecoveryBudgetCallback.Charge,
  reportCapacity?: IAutoMovieRecoveryFeasibleReportCapacity,
): IAutoMovieResult<IAutoMovieRecoveryMapJointResult, IAutoMovieRecoveryError, null> {
  const lagged: boolean = options.laggedLagrangianMetric === true;
  if (lagged && options.sqpAcceleration !== true)
    throw new Error(
      "camera-curvature: lagged metric requires explicit SQP acceleration",
    );
  const admitted: ReturnType<typeof prepareRecoveryFeasibleMapReporting> =
    prepareRecoveryFeasibleMapReporting(
      initialPoses,
      initialLandmarks,
      intrinsics,
      budget,
      options,
      charge,
      reportCapacity,
    );
  if (!admitted.success) return admitted;
  const {
    observations,
    cameraWidth,
    width,
    adaptive,
    agreementWork,
    retained,
    evaluationWork,
    modelWork,
    reporting,
  }: IAutoMovieRecoveryFeasibleMapReporting = admitted.value;
  const curvatureRequest: ReturnType<typeof admitRecoveryMapCurvature> | null = lagged
    ? admitRecoveryMapCurvature(
        cameraWidth,
        initialLandmarks.length,
        observations,
        retained,
        reporting.fitEntries,
        budget.maxLinearEntries,
        charge,
      )
    : null;
  if (curvatureRequest?.success === false) return curvatureRequest;
  const curvatureAdmission: IAutoMovieRecoveryCurvatureAdmission | null = curvatureRequest?.value ?? null;
  const curvature: IAutoMovieRecoveryCurvatureReport | null =
    curvatureAdmission === null
      ? null
      : {
          eligible: curvatureAdmission.eligible,
          models: 0,
          capacity: 0,
          noSeed: 0,
          attempted: 0,
          supported: 0,
          refused: 0,
          latestReason: null,
        };
  let seed: IAutoMovieRecoveryUntiltedEstimate | null = null;
  const initial: IAutoMovieRecoveryMapState = structuredClone({
    poses: initialPoses.slice(),
    landmarks: initialLandmarks.slice(),
  });
  const charts: readonly Pick<
    IAutoMovieRecoveryCameraChartCreation.IResult,
    "matrix"
  >[] = intrinsics.map(
    (matrix: readonly number[]): (typeof charts)[number] => ({
      matrix: matrix.slice(),
    }),
  );
  let minimumPointDesignRatio: number = Infinity,
    minimumCameraDesignRatio: number = Infinity;
  let initialSquaredError: number | null = null;
  let damping: number = 1e-3;
  let currentBlocks: readonly IAutoMovieRecoveryMapJointBlock[] | null = null;
  let currentGradient: readonly number[] | null = null;
  let currentBase: IAutoMovieRecoveryMapState | null = null;
  const regularization: IAutoMovieRecoveryRegularizationReport | null = adaptive
    ? {
        initialDamping: damping,
        finalDamping: damping,
        supportedUpdates: 0,
        unsupportedUpdates: 0,
        lastUpdate: null,
      }
    : null;
  function squared(state: IAutoMovieRecoveryMapState): number {
    let total: number = 0;
    for (const landmark of state.landmarks)
      for (const observation of landmark.observations) {
        const projected: IAutoMovieRecoveryMapProjection | null =
          projectRecoveryMapPoint(
            state.poses[observation.viewIndex]!,
            landmark.point,
            intrinsics[observation.viewIndex]!,
          );
        if (projected === null)
          throw new Error("camera-feasible: final positive depth required");
        total +=
          Math.hypot(
            projected.pixel[0] - observation.pixel[0],
            projected.pixel[1] - observation.pixel[1],
          ) ** 2;
      }
    return total;
  }
  type Problem = IAutoMovieRecoveryFeasibleProblem<IAutoMovieRecoveryMapState>;
  const fitted: ReturnType<typeof refineRecoveryFeasibleState<IAutoMovieRecoveryMapState>> =
    refineRecoveryFeasibleState(
      {
        initial,
        evaluate: (state: IAutoMovieRecoveryMapState): ReturnType<Problem["evaluate"]> => {
          const charged: ReturnType<typeof charge> = charge(evaluationWork);
          if (charged?.success === false) return charged;
          if (Math.abs(Math.hypot(...state.poses[1]!.translation) - 1) > 1e-10)
            return null;
          let cost: number = 0,
            square: number = 0;
          function observe(norm: number): void {
            cost +=
              norm * (norm / (Math.hypot(1, norm / policy.lossScalePx) + 1));
            square += norm * norm;
          }
          for (const landmark of state.landmarks) {
            const qualification: IAutoMovieRecoveryScenePointEvaluation =
              evaluateRecoveryScenePoint(
                landmark.point,
                landmark.observations,
                state.poses,
                charts,
                policy,
                observe,
              );
            if (
              !qualification.accepted ||
              qualification.acuteParallaxDegrees! <=
                policy.minimumPointParallaxDegrees
            )
              return null;
          }
          initialSquaredError ??= square;
          return cost;
        },
        linearize: (
          state: IAutoMovieRecoveryMapState,
        ): ReturnType<Problem["linearize"]> => {
          const charged: ReturnType<typeof charge> = charge(modelWork);
          if (charged?.success === false) return charged;
          if (lagged) {
            const counted: ReturnType<typeof charge> = charge(32);
            if (counted?.success === false) return counted;
            curvature!.models++;
          }
          const local: IAutoMovieRecoveryFeasibleMapLinearization =
            linearizeRecoveryFeasibleMap(state, intrinsics, policy);
          const solution: IAutoMovieRecoveryMapMetricFit =
            factorRecoveryMapMetric(
              local.blocks,
              policy.minimumDesignSingularRatio,
              damping,
              budget,
            );
          minimumPointDesignRatio = Math.min(
            minimumPointDesignRatio,
            solution.minimumPointDesignRatio,
          );
          minimumCameraDesignRatio = Math.min(
            minimumCameraDesignRatio,
            solution.cameraDesignRatio,
          );
          if (
            solution.minimumPointDesignRatio <=
              policy.minimumDesignSingularRatio ||
            solution.cameraDesignRatio <= policy.minimumDesignSingularRatio
          )
            throw new Error(
              "camera-feasible: strict original-rank interior required",
            );
          let metric: (typeof solution)["metric"] = solution.metric;
          let rows: IAutoMovieRecoveryFeasibleModel["rows"] | null = null;
          if (curvature !== null) {
            if (!curvatureAdmission!.eligible) {
              curvature.capacity++;
              curvature.latestReason = "capacity";
            } else if (seed === null) {
              curvature.noSeed++;
              curvature.latestReason = "no-seed";
            } else {
              const assembled: ReturnType<typeof charge> = charge(curvatureAdmission!.work);
              if (assembled?.success === false) return assembled;
              curvature.attempted++;
              const blocks: IAutoMovieRecoveryMapCurvatureBlocks | null =
                assembleRecoveryMapCurvature(
                  state,
                  intrinsics,
                  policy,
                  seed,
                  solution,
                  damping,
                );
              const optional: IAutoMovieRecoveryMapCurvatureFit =
                blocks === null
                  ? {
                      metric: null,
                      rows: null,
                      reason: "local-formation",
                    }
                  : factorRecoveryMapCurvature(
                      blocks,
                      solution.cameraScales,
                      solution.pointScales,
                      local.rows,
                    );
              curvature.latestReason = optional.reason;
              if (optional.metric !== null && optional.rows !== null) {
                metric = optional.metric;
                rows = optional.rows;
                curvature.supported++;
              } else curvature.refused++;
            }
          }
          if (adaptive) {
            currentBlocks = local.blocks;
            currentGradient = local.rows[0]!.values;
            currentBase = state;
          }
          return {
            rows: rows ?? local.rows.map(metric.whiten),
            physicalRows: local.rows,
            width,
            fromMetric: metric.unwhiten,
            toPhysicalCovector: metric.toPhysicalCovector,
          };
        },
        retract: (
          state: IAutoMovieRecoveryMapState,
          step: readonly number[],
        ): ReturnType<Problem["retract"]> => {
          const charged: ReturnType<typeof charge> = charge(8 * (width + observations) + 256);
          if (charged?.success === false) return charged;
          const value: IAutoMovieRecoveryMapState = {
            poses: [
              state.poses[0]!,
              stepRecoveryMapSeedPose(
                state.poses[1]!,
                createRecoveryMapTangent(state.poses[1]!.translation),
                step.slice(0, 5),
              ),
              ...state.poses
                .slice(2)
                .map(
                  (
                    pose: IAutoMovieRecoveryMapPose,
                    at: number,
                  ): IAutoMovieRecoveryMapPose =>
                    stepRecoveryMapPose(
                      pose,
                      step.slice(5 + 6 * at, 11 + 6 * at),
                    ),
                ),
            ],
            landmarks: state.landmarks.map(
              (
                landmark: IAutoMovieRecoveryMapLandmark,
                at: number,
              ): IAutoMovieRecoveryMapLandmark => ({
                ...landmark,
                point: [
                  landmark.point[0] + step[cameraWidth + 3 * at]!,
                  landmark.point[1] + step[cameraWidth + 3 * at + 1]!,
                  landmark.point[2] + step[cameraWidth + 3 * at + 2]!,
                ],
              }),
            ),
          };
          return { success: true, value };
        },
        constraintValues:
          options.sqpAcceleration === true
            ? (
                state: IAutoMovieRecoveryMapState,
                selected: readonly number[],
              ): ReturnType<NonNullable<Problem["constraintValues"]>> => {
                const charged: ReturnType<typeof charge> = charge(32 * (observations + width + selected.length));
                if (charged?.success === false) return charged;
                if (
                  selected.some(
                    (row: number, at: number): boolean =>
                      row < 1 ||
                      row > observations ||
                      (at > 0 && row <= selected[at - 1]!),
                  )
                )
                  throw new Error(
                    "camera-sqp: ordered original inequality rows required",
                  );
                if (
                  Math.abs(Math.hypot(...state.poses[1]!.translation) - 1) >
                  1e-10
                )
                  return null;
                const values: number[] = [];
                let row: number = 0,
                  at: number = 0;
                for (const landmark of state.landmarks)
                  for (const observation of landmark.observations) {
                    row++;
                    if (selected[at] !== row) continue;
                    const projected: IAutoMovieRecoveryMapProjection | null =
                      projectRecoveryMapPoint(
                        state.poses[observation.viewIndex]!,
                        landmark.point,
                        intrinsics[observation.viewIndex]!,
                      );
                    if (projected === null) return null;
                    const norm: number = Math.hypot(
                      projected.pixel[0] - observation.pixel[0],
                      projected.pixel[1] - observation.pixel[1],
                    );
                    const value: number =
                      (norm / policy.maximumReprojectionErrorPx) ** 2 - 1;
                    // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
                    if (value === Infinity) return null;
                    values.push(value);
                    at++;
                  }
                if (values.length !== selected.length)
                  throw new Error(
                    "camera-sqp: unchanged original observation population required",
                  );
                return values;
              }
            : undefined,
        requestUntiltedEstimate:
          curvatureAdmission?.eligible === true ? true : undefined,
        accepted:
          adaptive || lagged
            ? (
                base: IAutoMovieRecoveryMapState,
                increment: readonly number[],
                oldCost: number,
                newCost: number,
                estimate?: IAutoMovieRecoveryUntiltedEstimate | null,
              ): ReturnType<NonNullable<Problem["accepted"]>> => {
                if (curvatureAdmission?.eligible === true) {
                  if (estimate === undefined)
                    throw new Error(
                      "camera-curvature: explicitly requested current estimate required",
                    );
                  const copied: ReturnType<typeof copyRecoveryUntiltedEstimate> = copyRecoveryUntiltedEstimate(
                    estimate,
                    width,
                    observations + 1,
                    charge,
                  );
                  if (!copied.success) return copied;
                  seed = copied.value;
                }
                if (adaptive) {
                  const charged: ReturnType<typeof charge> = charge(agreementWork);
                  if (charged?.success === false) return charged;
                  if (
                    currentBase !== base ||
                    currentBlocks === null ||
                    currentGradient === null ||
                    increment.length !== width ||
                    newCost >= oldCost
                  )
                    throw new Error(
                      "camera-regularization: selected current-base actual decrease required",
                    );
                  const prediction: number | null = predictRecoveryMapDecrease(
                    currentBlocks,
                    currentGradient,
                    increment,
                  );
                  const update: NonNullable<
                    IAutoMovieRecoveryRegularizationReport["lastUpdate"]
                  > = updateRecoveryRegularization(
                    damping,
                    oldCost - newCost,
                    prediction,
                  );
                  damping = update.damping;
                  regularization!.finalDamping = damping;
                  if (update.supported) regularization!.supportedUpdates++;
                  else regularization!.unsupportedUpdates++;
                  regularization!.lastUpdate = update;
                  currentBlocks = null;
                  currentGradient = null;
                  currentBase = null;
                }
              }
            : undefined,
      },
      budget.maxRefinementIterations,
      1e-8,
      options.directionBudget,
      checkpoint,
      charge,
      options.sqpAcceleration === true
        ? {
            maxSweeps: budget.maxSingularSweeps,
            minimumSingularRatio: policy.minimumDesignSingularRatio,
            maxEntries: options.directionBudget.maxEntries,
            maxResidentEntries: reporting.fitEntries,
            retainedEntries: curvatureAdmission?.retainedEntries ?? retained,
            maxWork: options.directionBudget.maxWork,
          }
        : undefined,
    );
  if (!fitted.success) return fitted;
  const fit: IAutoMovieRecoveryFeasibleFit<IAutoMovieRecoveryMapState> = fitted.value;
  const measured: ReturnType<typeof charge> = charge(evaluationWork);
  if (measured?.success === false) return measured;
  const value: IAutoMovieRecoveryMapJointResult = {
    ...fit.state,
    report: {
      converged: fit.converged,
      termination: fit.termination === "kkt" ? "pixel-kkt" : fit.termination,
      iterations: fit.iterations,
      acceptedSteps: fit.acceptedSteps,
      observationCount: observations,
      initialCost: fit.initialCost,
      finalCost: fit.finalCost,
      initialSquaredError: initialSquaredError!,
      finalSquaredError: squared(fit.state),
      minimumCameraDesignRatio,
      minimumPointDesignRatio,
      feasible: createRecoveryFeasibleDiagnostics(fit),
      ...(regularization === null
        ? {}
        : { regularization: { ...regularization } }),
      ...(curvature === null ? {} : { curvature: { ...curvature } }),
    },
  };
  return { success: true, value };
}
