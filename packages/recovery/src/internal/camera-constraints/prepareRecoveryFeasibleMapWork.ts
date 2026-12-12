import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoveryFeasibleMapWork,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapPose,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  isRecoveryMapIdentityGauge,
} from "../camera-calibration/isRecoveryMapIdentityGauge";
import { refuseRecoveryFeasibleCapacity } from "./refuseRecoveryFeasibleCapacity";

/**
 * Size numerical storage and work for a fixed map with at least two cameras,
 * six tracked points and a fixed identity first pose.
 */
export function prepareRecoveryFeasibleMapWork(
  initialPoses: readonly IAutoMovieRecoveryMapPose[],
  initialLandmarks: readonly IAutoMovieRecoveryMapLandmark[],
  intrinsics: readonly (readonly number[])[],
  budget: IAutoMovieRecoveryCameraMapBudget,
  options: IAutoMovieRecoveryFeasibleJointOptions,
  charge: AutoMovieRecoveryBudgetCallback.Charge,
): IAutoMovieResult<IAutoMovieRecoveryFeasibleMapWork, IAutoMovieRecoveryError, null> {
  const cameras: number = initialPoses.length;
  const points: number = initialLandmarks.length;
  if (points < 6 || cameras < 2 || points > budget.maxTracks)
    throw new Error("camera-feasible: bounded landmark metadata required");
  const charged: ReturnType<typeof charge> = charge(4 * points);
  if (charged?.success === false) return charged;
  const observations: number = initialLandmarks.reduce(
    (sum: number, landmark: IAutoMovieRecoveryMapLandmark): number =>
      sum + landmark.observations.length,
    0,
  );
  const cameraWidth: number = 6 * cameras - 7;
  const width: number = cameraWidth + 3 * points;
  const adaptive: boolean = options.adaptiveRegularization === true;
  const agreementEntries: number = adaptive
    ? 4 * observations * (cameraWidth + 4) + 8 * width + 256
    : 0;
  const agreementWork: number = adaptive
    ? 32 * (observations * (cameraWidth + 4) + width + points + 1)
    : 0;
  // Every whitened pixel row has at most C camera and three point entries;
  // the dense objective has width entries. Reserve both result step copies.
  const directionCoefficients: number =
    width + observations * (cameraWidth + 3);
  const directionRows: number = observations + 1;
  const directionEntries: number =
    2 * directionCoefficients + 3 * directionRows + 2 * width + 128;
  const minimumDirectionWork: number =
    288 * directionCoefficients + 1058 * directionRows + 137 * width + 1025;
  // Four detached pose/point records need at most48V+16L scalars. The two
  // additionally retained best/mixed increments need2n=12V+6L-14; their
  // total60V+22L is below64*(E+L+V+1). The current increment is in16n.
  const retained: number =
    24 * observations * (cameraWidth + 20) +
    24 * cameraWidth * cameraWidth +
    24 * points * (cameraWidth + 4) +
    16 * width +
    128 +
    64 +
    64 * (observations + points + cameras + 1) +
    agreementEntries;
  const evaluationWork: number =
    8 * observations * (cameraWidth + 4) +
    32 *
      initialLandmarks.reduce(
        (sum: number, landmark: IAutoMovieRecoveryMapLandmark): number =>
          sum + landmark.observations.length ** 2,
        0,
      );
  const modelWork: number =
    12 * observations * (cameraWidth + 4) +
    8 * observations * cameraWidth * cameraWidth +
    12 * points * (cameraWidth + 4) +
    4 * (2 * observations + points) * cameraWidth * cameraWidth +
    4 * budget.maxSingularSweeps * cameraWidth ** 3 +
    54 * budget.maxSingularSweeps * (observations + points) +
    512;
  const identityGauge: boolean = isRecoveryMapIdentityGauge(initialPoses[0]!);
  if (
    cameras < 2 ||
    intrinsics.length !== cameras ||
    points < 6 ||
    points > budget.maxTracks ||
    observations > budget.maxObservations ||
    (adaptive && (agreementEntries <= 0 || agreementWork <= 0)) ||
    ![
      retained,
      evaluationWork,
      modelWork,
      options.maxResidentLinearEntries,
      directionCoefficients,
      directionEntries,
      minimumDirectionWork,
      options.directionBudget.maxEntries,
      options.directionBudget.maxIterations,
      options.directionBudget.maxWork,
    ].every((value: number): boolean => value > 0) ||
    !identityGauge
  )
    throw new Error(
      "camera-feasible: bounded full-population identity gauge required",
    );
  // Only valid population-dependent capacity is recoverable by a scene owner.
  // Unsafe arithmetic, malformed configuration and the original gauge above
  // remain core errors even when a declared resource ceiling is also too small.
  if (retained > options.maxResidentLinearEntries)
    return refuseRecoveryFeasibleCapacity("resident", "$options.maxResidentLinearEntries", retained, options.maxResidentLinearEntries);
  if (directionEntries > options.directionBudget.maxEntries)
    return refuseRecoveryFeasibleCapacity("direction-entries", "$options.directionBudget.maxEntries", directionEntries, options.directionBudget.maxEntries);
  if (minimumDirectionWork > options.directionBudget.maxWork)
    return refuseRecoveryFeasibleCapacity("direction-work", "$options.directionBudget.maxWork", minimumDirectionWork, options.directionBudget.maxWork);
  return {
    success: true,
    value: {
      observations,
      cameraWidth,
      width,
      adaptive,
      agreementWork,
      retained,
      evaluationWork,
      modelWork,
    },
  };
}
