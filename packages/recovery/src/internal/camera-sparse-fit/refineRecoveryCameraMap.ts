import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryCameraMapPolicy,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoveryFeasibleReportCapacity,
  IAutoMovieRecoveryMapEvaluation,
  IAutoMovieRecoveryMapJointBlock,
  IAutoMovieRecoveryMapJointResult,
  IAutoMovieRecoveryMapJointStep,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryMapProjection,
  IAutoMovieResult,
} from "@automovie/interface";

import { createRecoveryMapTangent } from "../camera-calibration/createRecoveryMapTangent";
import {
  differentiateRecoveryMapTangent,
} from "../camera-calibration/differentiateRecoveryMapTangent";
import { projectRecoveryMapPoint } from "../camera-calibration/projectRecoveryMapPoint";
import { stepRecoveryMapPose } from "../camera-calibration/stepRecoveryMapPose";
import { stepRecoveryMapSeedPose } from "../camera-calibration/stepRecoveryMapSeedPose";
import { refineRecoveryCameraMapFeasible } from "./refineRecoveryCameraMapFeasible";
import { solveRecoveryMapJointStep } from "./solveRecoveryMapJointStep";

/**
 * Refine registered cameras and landmarks in one gauge using their fixed
 * pixel observations.
 */
export function refineRecoveryCameraMap(
  initialPoses: readonly IAutoMovieRecoveryMapPose[],
  initialLandmarks: readonly IAutoMovieRecoveryMapLandmark[],
  intrinsics: readonly (readonly number[])[],
  policy: IAutoMovieRecoveryCameraMapPolicy,
  budget: IAutoMovieRecoveryCameraMapBudget,
  checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
  charge: AutoMovieRecoveryBudgetCallback.Charge = (): undefined => undefined,
  feasible?: IAutoMovieRecoveryFeasibleJointOptions | undefined,
  reportCapacity?: IAutoMovieRecoveryFeasibleReportCapacity | undefined,
): IAutoMovieResult<IAutoMovieRecoveryMapJointResult, IAutoMovieRecoveryError, null> {
  if (feasible !== undefined)
    return refineRecoveryCameraMapFeasible(
      initialPoses,
      initialLandmarks,
      intrinsics,
      policy,
      budget,
      feasible,
      checkpoint,
      charge,
      reportCapacity,
    );
  if (
    initialPoses.length < 2 ||
    intrinsics.length !== initialPoses.length ||
    initialLandmarks.length < 6 ||
    initialLandmarks.length > budget.maxTracks
  )
    throw new Error(
      "camera-map: at least two cameras and bounded landmarks required",
    );
  if (
    initialPoses[0]!.rotation.length !== 9 ||
    initialPoses[0]!.rotation.some(
      (value: number, at: number): boolean =>
        value !== (at === 0 || at === 4 || at === 8 ? 1 : 0),
    ) ||
    initialPoses[0]!.translation.some((value: number): boolean => value !== 0)
  )
    throw new Error("camera-map: identity first-camera gauge required");
  let poses: IAutoMovieRecoveryMapPose[] = initialPoses.map(
    (pose: IAutoMovieRecoveryMapPose): IAutoMovieRecoveryMapPose => ({
      rotation: pose.rotation.slice(),
      translation: [...pose.translation],
    }),
  );
  let landmarks: IAutoMovieRecoveryMapLandmark[] = initialLandmarks.map(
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
  const observationCount: number = landmarks.reduce(
    (sum: number, landmark: IAutoMovieRecoveryMapLandmark): number =>
      sum + landmark.observations.length,
    0,
  );
  const cameraWidth: number = 6 * poses.length - 7;
  const localEntries: number =
    Math.max(2 * observationCount, 2 * poses.length + 3) * (cameraWidth + 4);
  const reducedEntries: number =
    (2 * observationCount + 2 * cameraWidth) * cameraWidth;
  const sweepWork: number =
    4 * (2 * observationCount + landmarks.length) * cameraWidth * cameraWidth +
    4 * budget.maxSingularSweeps * cameraWidth * cameraWidth * cameraWidth +
    54 * budget.maxSingularSweeps * (observationCount + landmarks.length);
  if (
    observationCount > budget.maxObservations ||
    localEntries > budget.maxLinearEntries ||
    reducedEntries > budget.maxLinearEntries
  )
    throw new Error("camera-map: joint observation budget exceeded");
  for (const landmark of landmarks) {
    const views: number[] = landmark.observations.map(
      (observation: (typeof landmark.observations)[number]): number =>
        observation.viewIndex,
    );
    if (
      views.length < 2 ||
      views.length > poses.length ||
      new Set(views).size !== views.length ||
      views.some((view: number): boolean => view < 0 || view >= poses.length)
    )
      throw new Error(
        "camera-map: distinct registered observations required per landmark",
      );
  }
  function evaluate(
    cameras: readonly IAutoMovieRecoveryMapPose[],
    points: readonly IAutoMovieRecoveryMapLandmark[],
  ): IAutoMovieRecoveryMapEvaluation | null {
    const tangent: [number, number, number][] | null =
      differentiateRecoveryMapTangent(
        cameras[1]!.translation,
        createRecoveryMapTangent(cameras[1]!.translation),
      );
    if (tangent === null)
      throw new Error("camera-map-chart: nonrepresentable seed differential");
    const blocks: IAutoMovieRecoveryMapJointBlock[] = [];
    let cost: number = 0,
      squared: number = 0;
    for (const landmark of points) {
      const block: (typeof blocks)[number] = {
        pointRows: [],
        cameraRows: [],
        right: [],
      };
      for (const observation of landmark.observations) {
        const view: number = observation.viewIndex;
        const projected: IAutoMovieRecoveryMapProjection | null =
          projectRecoveryMapPoint(
            cameras[view]!,
            landmark.point,
            intrinsics[view]!,
          );
        if (projected === null) return null;
        const residual: number[] = projected.pixel.map(
          (value: number, axis: number): number =>
            value - observation.pixel[axis]!,
        );
        const norm: number = Math.hypot(...residual),
          hypotenuse: number = Math.hypot(1, norm / policy.lossScalePx),
          weight: number = 1 / Math.sqrt(hypotenuse);
        cost += norm * (norm / (hypotenuse + 1));
        squared += norm * norm;
        for (let axis: number = 0; axis < 2; axis++) {
          const row: number[] = new Array<number>(cameraWidth).fill(0),
            local: number[] = projected.cameraJacobian[axis]!;
          if (view === 1) {
            for (let column: number = 0; column < 3; column++)
              row[column] = local[column]!;
            for (let column: number = 0; column < 2; column++)
              row[3 + column] = tangent[column]!.reduce(
                (sum: number, value: number, at: number): number =>
                  sum + value * local[3 + at]!,
                0,
              );
          } else if (view >= 2)
            for (let column: number = 0; column < 6; column++)
              row[5 + 6 * (view - 2) + column] = local[column]!;
          block.cameraRows.push(
            row.map((value: number): number => value * weight),
          );
          block.pointRows.push(
            projected.pointJacobian[axis]!.map(
              (value: number): number => value * weight,
            ),
          );
          block.right.push(-residual[axis]! * weight);
        }
      }
      blocks.push(block);
    }
    return { cost, squared, blocks };
  }
  let charged: ReturnType<typeof charge> = charge(2 * observationCount * (cameraWidth + 4) + 512);
  if (charged?.success === false) return charged;
  let current: IAutoMovieRecoveryMapEvaluation | null = evaluate(
    poses,
    landmarks,
  );
  if (current === null)
    throw new Error("camera-map: nonpositive initial landmark depth");
  const initialCost: number = current.cost,
    initialSquaredError: number = current.squared;
  let damping: number = 1e-3,
    iterations: number = 0,
    acceptedSteps: number = 0,
    minimumCameraDesignRatio: number = Infinity,
    minimumPointDesignRatio: number = Infinity;
  let termination: IAutoMovieRecoveryMapJointResult["report"]["termination"] =
    "iteration-budget";
  for (; iterations < budget.maxRefinementIterations; iterations++) {
    const polled: ReturnType<typeof checkpoint> = checkpoint();
    if (polled?.success === false) return polled;
    charged = charge(sweepWork);
    if (charged?.success === false) return charged;
    const solution: IAutoMovieRecoveryMapJointStep = solveRecoveryMapJointStep(
      current.blocks,
      policy.minimumDesignSingularRatio,
      damping,
      budget,
    );
    minimumCameraDesignRatio = Math.min(
      minimumCameraDesignRatio,
      solution.cameraDesignRatio,
    );
    minimumPointDesignRatio = Math.min(
      minimumPointDesignRatio,
      solution.minimumPointDesignRatio,
    );
    if (solution.gradient <= 1e-8) {
      termination = "gradient";
      break;
    }
    charged = charge(256);
    if (charged?.success === false) return charged;
    const trialPoses: IAutoMovieRecoveryMapPose[] = [
      poses[0]!,
      stepRecoveryMapSeedPose(
        poses[1]!,
        createRecoveryMapTangent(poses[1]!.translation),
        solution.cameraStep.slice(0, 5),
      ),
      ...poses
        .slice(2)
        .map(
          (
            pose: IAutoMovieRecoveryMapPose,
            at: number,
          ): IAutoMovieRecoveryMapPose =>
            stepRecoveryMapPose(
              pose,
              solution.cameraStep.slice(5 + 6 * at, 11 + 6 * at),
            ),
        ),
    ];
    const trialPoints: IAutoMovieRecoveryMapLandmark[] = landmarks.map(
      (
        landmark: IAutoMovieRecoveryMapLandmark,
        at: number,
      ): IAutoMovieRecoveryMapLandmark => ({
        ...landmark,
        point: [
          landmark.point[0] + solution.pointSteps[at]![0],
          landmark.point[1] + solution.pointSteps[at]![1],
          landmark.point[2] + solution.pointSteps[at]![2],
        ],
      }),
    );
    charged = charge(512);
    if (charged?.success === false) return charged;
    const trial: IAutoMovieRecoveryMapEvaluation | null = evaluate(
      trialPoses,
      trialPoints,
    );
    if (trial !== null && trial.cost < current.cost) {
      const decrease: number = current.cost - trial.cost;
      poses = trialPoses;
      landmarks = trialPoints;
      current = trial;
      acceptedSteps++;
      damping /= 3;
      const maximumStep: number = solution.pointSteps.reduce(
        (maximum: number, point: [number, number, number]): number =>
          Math.max(maximum, Math.hypot(...point)),
        solution.cameraStep.reduce(
          (norm: number, value: number): number => Math.hypot(norm, value),
          0,
        ),
      );
      if (maximumStep <= 1e-8) {
        termination = "step";
        iterations++;
        break;
      }
      if (decrease <= 1e-8 * Math.max(1, current.cost)) {
        termination = "cost";
        iterations++;
        break;
      }
    } else damping *= 10;
    if (damping <= 0) throw new Error("camera-map: exhausted joint damping");
  }
  const value: IAutoMovieRecoveryMapJointResult = {
    poses,
    landmarks,
    report: {
      converged: termination !== "iteration-budget",
      termination,
      iterations,
      acceptedSteps,
      observationCount,
      initialCost,
      finalCost: current.cost,
      initialSquaredError,
      finalSquaredError: current.squared,
      minimumCameraDesignRatio,
      minimumPointDesignRatio,
    },
  };
  return { success: true, value };
}
