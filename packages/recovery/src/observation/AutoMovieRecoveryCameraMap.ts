import type {
  AutoMovieRecoveryBudgetCallback,
  AutoMovieRecoverySceneWorkKind,
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryCameraMapEstimate,
  IAutoMovieRecoveryCameraMapInput,
  IAutoMovieRecoveryCameraMapPolicy,
  IAutoMovieRecoveryCameraPairAdmission,
  IAutoMovieRecoveryCameraPairEstimate,
  IAutoMovieRecoveryCameraPairInput,
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryCameraSceneEstimate,
  IAutoMovieRecoveryCameraSceneInput,
  IAutoMovieRecoveryCheckpointReporting,
  IAutoMovieRecoveryCurvatureAdmission,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleArithmetic,
  IAutoMovieRecoveryFeasibleDiagnostics,
  IAutoMovieRecoveryFeasibleDirection,
  IAutoMovieRecoveryFeasibleFit,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoveryFeasibleMapLinearization,
  IAutoMovieRecoveryFeasibleMapReporting,
  IAutoMovieRecoveryFeasibleMapWork,
  IAutoMovieRecoveryFeasibleModel,
  IAutoMovieRecoveryFeasibleProblem,
  IAutoMovieRecoveryFeasibleReportCapacity,
  IAutoMovieRecoveryFeasibleTrialSelection,
  IAutoMovieRecoveryFeasibleTrials,
  IAutoMovieRecoveryImageDirectionSolverCreation,
  IAutoMovieRecoveryImageFeaturesExtraction,
  IAutoMovieRecoveryImageFeaturesMatching,
  IAutoMovieRecoveryMapCurvatureBlocks,
  IAutoMovieRecoveryMapCurvatureFit,
  IAutoMovieRecoveryMapDesignFactor,
  IAutoMovieRecoveryMapDesignFit,
  IAutoMovieRecoveryMapJointBlock,
  IAutoMovieRecoveryMapJointPreparation,
  IAutoMovieRecoveryMapJointResult,
  IAutoMovieRecoveryMapJointStep,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapLocalCurvature,
  IAutoMovieRecoveryMapMetric,
  IAutoMovieRecoveryMapMetricFit,
  IAutoMovieRecoveryMapMetricScales,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryMapProjection,
  IAutoMovieRecoveryMapState,
  IAutoMovieRecoveryMapTriangularMetric,
  IAutoMovieRecoveryPoseModelCreation,
  IAutoMovieRecoveryPoseResidualsLinearize,
  IAutoMovieRecoveryRegularizationUpdate,
  IAutoMovieRecoveryRelativePoseStep,
  IAutoMovieRecoverySceneCandidate,
  IAutoMovieRecoverySceneCheckpoint,
  IAutoMovieRecoverySceneCheckpointTrace,
  IAutoMovieRecoverySceneFeasibleRouting,
  IAutoMovieRecoverySceneGrowth,
  IAutoMovieRecoveryScenePointEvaluation,
  IAutoMovieRecoverySceneRegistration,
  IAutoMovieRecoverySceneWork,
  IAutoMovieRecoverySqpArc,
  IAutoMovieRecoverySqpMix,
  IAutoMovieRecoverySqpOptions,
  IAutoMovieRecoverySqpTightening,
  IAutoMovieRecoveryTrackLinkage,
  IAutoMovieRecoveryTrackPair,
  IAutoMovieRecoveryUntiltedEstimate,
  IAutoMovieResult,
  IAutoMovieSimplexAtom,
  IAutoMovieSimplexBudget,
  IAutoMovieSimplexMinimum,
} from "@automovie/interface";

import type {
  IRecoveryInverseCameraChart,
} from "../internal/camera-calibration/IRecoveryInverseCameraChart";
import type {
  IRecoveryPoseModel,
} from "../internal/camera-calibration/IRecoveryPoseModel";
import type {
  IRecoveryPoseModelPose,
} from "../internal/camera-calibration/IRecoveryPoseModelPose";
import {
  createRecoveryCameraChart,
} from "../internal/camera-calibration/createRecoveryCameraChart";
import {
  createRecoveryImageDirectionSolver,
} from "../internal/camera-calibration/createRecoveryImageDirectionSolver";
import {
  createRecoveryMapTangent,
} from "../internal/camera-calibration/createRecoveryMapTangent";
import {
  createRecoveryPoseModel,
} from "../internal/camera-calibration/createRecoveryPoseModel";
import {
  differentiateRecoveryMapProjection,
} from "../internal/camera-calibration/differentiateRecoveryMapProjection";
import {
  differentiateRecoveryMapTangent,
} from "../internal/camera-calibration/differentiateRecoveryMapTangent";
import {
  isRecoveryMapIdentityGauge,
} from "../internal/camera-calibration/isRecoveryMapIdentityGauge";
import {
  projectRecoveryMapPoint,
} from "../internal/camera-calibration/projectRecoveryMapPoint";
import { stepRecoveryMapPose } from "../internal/camera-calibration/stepRecoveryMapPose";
import {
  stepRecoveryMapSeedPose,
} from "../internal/camera-calibration/stepRecoveryMapSeedPose";
import {
  stepRecoveryRelativePose,
} from "../internal/camera-calibration/stepRecoveryRelativePose";
import {
  chooseRecoverySqpTightening,
} from "../internal/camera-constraints/chooseRecoverySqpTightening";
import {
  copyRecoveryUntiltedEstimate,
} from "../internal/camera-constraints/copyRecoveryUntiltedEstimate";
import {
  createRecoveryFeasibleDiagnostics,
} from "../internal/camera-constraints/createRecoveryFeasibleDiagnostics";
import {
  createRecoveryFeasibleSqpArc,
} from "../internal/camera-constraints/createRecoveryFeasibleSqpArc";
import {
  isRecoveryCameraNumericalRefusal,
} from "../internal/camera-constraints/isRecoveryCameraNumericalRefusal";
import {
  measureRecoveryFeasibleArithmetic,
} from "../internal/camera-constraints/measureRecoveryFeasibleArithmetic";
import {
  mixRecoveryFeasibleSqpStep,
} from "../internal/camera-constraints/mixRecoveryFeasibleSqpStep";
import {
  predictRecoveryMapDecrease,
} from "../internal/camera-constraints/predictRecoveryMapDecrease";
import {
  prepareRecoveryFeasibleMapReporting,
} from "../internal/camera-constraints/prepareRecoveryFeasibleMapReporting";
import {
  prepareRecoveryFeasibleMapWork,
} from "../internal/camera-constraints/prepareRecoveryFeasibleMapWork";
import {
  prepareRecoveryFeasibleReportCapacity,
} from "../internal/camera-constraints/prepareRecoveryFeasibleReportCapacity";
import {
  refineRecoveryFeasibleState,
} from "../internal/camera-constraints/refineRecoveryFeasibleState";
import {
  selectRecoveryFeasibleTrial,
} from "../internal/camera-constraints/selectRecoveryFeasibleTrial";
import {
  solveRecoveryFeasibleDirection,
} from "../internal/camera-constraints/solveRecoveryFeasibleDirection";
import {
  admitRecoveryCameraMap,
} from "../internal/camera-estimation/admitRecoveryCameraMap";
import {
  admitRecoveryCameraPair,
} from "../internal/camera-estimation/admitRecoveryCameraPair";
import {
  admitRecoveryCameraScene,
} from "../internal/camera-estimation/admitRecoveryCameraScene";
import {
  createRecoveryCameraEstimate,
} from "../internal/camera-estimation/createRecoveryCameraEstimate";
import {
  createRecoveryCameraMap,
} from "../internal/camera-estimation/createRecoveryCameraMap";
import {
  createRecoveryCameraScene,
} from "../internal/camera-estimation/createRecoveryCameraScene";
import type {
  RecoverySceneSeedReportObserver,
} from "../internal/camera-scene/RecoverySceneSeedReportObserver";
import {
  assertRecoverySceneLinearRetention,
} from "../internal/camera-scene/assertRecoverySceneLinearRetention";
import {
  collectRecoverySceneSupport,
} from "../internal/camera-scene/collectRecoverySceneSupport";
import {
  completeRecoverySceneCheckpoint,
} from "../internal/camera-scene/completeRecoverySceneCheckpoint";
import {
  createRecoverySceneSeedReportObserver,
} from "../internal/camera-scene/createRecoverySceneSeedReportObserver";
import {
  describeRecoverySceneRegistration,
} from "../internal/camera-scene/describeRecoverySceneRegistration";
import {
  evaluateRecoveryScenePoint,
} from "../internal/camera-scene/evaluateRecoveryScenePoint";
import {
  growRecoverySceneLandmarks,
} from "../internal/camera-scene/growRecoverySceneLandmarks";
import {
  prepareRecoveryCheckpointReportCapacity,
} from "../internal/camera-scene/prepareRecoveryCheckpointReportCapacity";
import {
  prepareRecoverySceneFeasibleRouting,
} from "../internal/camera-scene/prepareRecoverySceneFeasibleRouting";
import {
  prepareRecoverySceneReportCapacity,
} from "../internal/camera-scene/prepareRecoverySceneReportCapacity";
import { spendRecoverySceneWork } from "../internal/camera-scene/spendRecoverySceneWork";
import {
  admitRecoveryMapCurvature,
} from "../internal/camera-sparse-fit/admitRecoveryMapCurvature";
import {
  assembleRecoveryMapCurvature,
} from "../internal/camera-sparse-fit/assembleRecoveryMapCurvature";
import {
  createRecoveryMapMetric,
} from "../internal/camera-sparse-fit/createRecoveryMapMetric";
import {
  createRecoveryMapTriangularMetric,
} from "../internal/camera-sparse-fit/createRecoveryMapTriangularMetric";
import {
  factorRecoveryMapCurvature,
} from "../internal/camera-sparse-fit/factorRecoveryMapCurvature";
import {
  factorRecoveryMapDesign,
} from "../internal/camera-sparse-fit/factorRecoveryMapDesign";
import {
  factorRecoveryMapMetric,
} from "../internal/camera-sparse-fit/factorRecoveryMapMetric";
import {
  linearizeRecoveryFeasibleMap,
} from "../internal/camera-sparse-fit/linearizeRecoveryFeasibleMap";
import {
  linearizeRecoveryPoseResiduals,
} from "../internal/camera-sparse-fit/linearizeRecoveryPoseResiduals";
import {
  prepareRecoveryMapJointBlocks,
} from "../internal/camera-sparse-fit/prepareRecoveryMapJointBlocks";
import {
  refineRecoveryCameraMap,
} from "../internal/camera-sparse-fit/refineRecoveryCameraMap";
import {
  refineRecoveryCameraMapFeasible,
} from "../internal/camera-sparse-fit/refineRecoveryCameraMapFeasible";
import {
  solveRecoveryMapDesign,
} from "../internal/camera-sparse-fit/solveRecoveryMapDesign";
import {
  solveRecoveryMapJointStep,
} from "../internal/camera-sparse-fit/solveRecoveryMapJointStep";
import {
  updateRecoveryRegularization,
} from "../internal/camera-sparse-fit/updateRecoveryRegularization";
import {
  validateRecoveryMapMetricRow,
} from "../internal/camera-sparse-fit/validateRecoveryMapMetricRow";
import {
  validateRecoveryMapMetricScaleSet,
} from "../internal/camera-sparse-fit/validateRecoveryMapMetricScaleSet";

/** Estimates and refines calibrated camera maps. */
export namespace AutoMovieRecoveryCameraMap {
  /**
   * Admits three fixed RGB8 views with unique identities and corrected
   * calibration.
   *
   * Returns charts in input order. The first two views have a seed cap within
   * the total pixel cap. Invalid inputs or unrepresentable chart arithmetic
   * return an admission finding before extraction.
   */
  export function admitCameraMap(
    input: IAutoMovieRecoveryCameraMapInput,
  ): IAutoMovieResult<IAutoMovieRecoveryCameraChartCreation.IResult[], IAutoMovieRecoveryError.IAdmission, null> {
    return admitRecoveryCameraMap(input);
  }

  /**
   * Admit exactly two fixed RGB8 views with unique identities under one
   * asserted scene. Return their row-major pinhole matrices and analytic
   * inverses in source order, with the total pixel count. Invalid provenance,
   * raster size, policy, budgets or chart arithmetic prevent extraction and return an admission finding.
   */
  export function admitCameraPair(
    input: IAutoMovieRecoveryCameraPairInput,
  ): IAutoMovieResult<IAutoMovieRecoveryCameraPairAdmission.IResult, IAutoMovieRecoveryError.IAdmission, null> {
    return admitRecoveryCameraPair(input);
  }

  /**
   * Admit at least three fixed RGB8 views within the scene's view cap, and
   * return supplied corrected pinhole charts in source order. Views zero and
   * one define the seed and have a separate pixel cap. Invalid view metadata,
   * controls, aggregate pixels or chart arithmetic prevent extraction and return an admission finding.
   */
  export function admitCameraScene(
    input: IAutoMovieRecoveryCameraSceneInput,
  ): IAutoMovieResult<IAutoMovieRecoveryCameraChartCreation.IResult[], IAutoMovieRecoveryError.IAdmission, null> {
    return admitRecoveryCameraScene(input);
  }

  /**
   * Construct row-major pinhole calibration and analytic inverse from admitted
   * focal lengths, skew and principal point in pixels. Integer coordinates
   * identify pixel centres. Nonpositive focal lengths or pixel increments lost
   * in the binary64 round trip return an admission finding.
   */
  export function createCameraChart(
    view: IAutoMovieRecoveryCameraPairInput["views"][number],
  ): IAutoMovieResult<IAutoMovieRecoveryCameraChartCreation.IResult, IAutoMovieRecoveryError.IAdmission, null> {
    return createRecoveryCameraChart(view);
  }

  /**
   * Qualify the relative pose of two admitted calibrated views from their
   * tentative correspondences. The accepted record contains measured consensus
   * and a transform in the first camera's unit-baseline gauge. A refusal keeps
   * its reasons and measured observations. Progress callback errors propagate.
   */
  export function createCameraEstimate(
    input: IAutoMovieRecoveryCameraPairInput,
    features: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult[],
    matches: IAutoMovieRecoveryImageFeaturesMatching.IResult,
    charts: [
      IAutoMovieRecoveryCameraChartCreation.IResult,
      IAutoMovieRecoveryCameraChartCreation.IResult,
    ],
    checkpoint: AutoMovieRecoveryBudgetCallback.Progress,
  ): IAutoMovieResult<IAutoMovieRecoveryCameraPairEstimate, IAutoMovieRecoveryError, IAutoMovieRecoveryCameraPairEstimate | null> {
    return createRecoveryCameraEstimate(
      input,
      features,
      matches,
      charts,
      checkpoint,
    );
  }

  /**
   * Seeds a sparse map from three calibrated views and their feature pairs.
   *
   * The first pair establishes the conditional unit baseline. Resection uses
   * only seed-supported landmarks. The result distinguishes accepted, seed-only
   * and refused maps.
   */
  export function createCameraMap(
    input: IAutoMovieRecoveryCameraMapInput,
    features: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult[],
    charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
    pairs: readonly IAutoMovieRecoveryTrackPair[],
    descriptorComparisons: number,
    checkpoint: AutoMovieRecoveryBudgetCallback.Progress,
  ): IAutoMovieResult<IAutoMovieRecoveryCameraMapEstimate, IAutoMovieRecoveryError, IAutoMovieRecoveryCameraMapEstimate | null> {
    return createRecoveryCameraMap(
      input,
      features,
      charts,
      pairs,
      descriptorComparisons,
      checkpoint,
    );
  }

  /**
   * Grows one sparse component from globally linked calibrated observations.
   *
   * Views zero and one set the unit seed-baseline gauge. Omitted feasible
   * settings use default joint fitting. Failed candidates retain the prior
   * component.
   */
  export function createCameraScene(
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
    return createRecoveryCameraScene(
      input,
      features,
      charts,
      pairs,
      descriptorComparisons,
      checkpoint,
      feasible,
    );
  }

  /**
   * Factor two finite direction columns and return their singular-value ratio
   * and reusable least-squares solve. Supply the caller's admission ratio. A
   * weak direction system throws. Each solve takes one value per direction in
   * the original view order and returns two coordinate coefficients.
   */
  export function createImageDirectionSolver(
    directions: readonly [number, number][],
    minimumRatio: number,
  ): IAutoMovieRecoveryImageDirectionSolverCreation.IResult {
    return createRecoveryImageDirectionSolver(directions, minimumRatio);
  }

  /**
   * Build the pixel epipolar matrix and five local derivatives from a near-unit
   * two-view translation. Rotation acts on the left in radians. The returned
   * tangent basis gives the two dimensionless translation increments.
   * Unresolved or nonunit gauge throws.
   */
  export function createPoseModel(
    pose: IRecoveryPoseModelPose,
    first: IRecoveryInverseCameraChart,
    second: IRecoveryInverseCameraChart,
  ): IRecoveryPoseModel {
    return createRecoveryPoseModel(pose, first, second);
  }

  /**
   * Linearizes the robust objective and retained pixel-error disks.
   *
   * Camera coordinates come before three per landmark. The objective uses
   * squared pixels and constraints are dimensionless. Nonpositive depth,
   * unresolved seed tangent or an already infeasible observation throws.
   */
  export function linearizeFeasibleMap(
    state: IAutoMovieRecoveryMapState,
    intrinsics: readonly (readonly number[])[],
    policy: IAutoMovieRecoveryCameraMapPolicy,
  ): IAutoMovieRecoveryFeasibleMapLinearization {
    return linearizeRecoveryFeasibleMap(state, intrinsics, policy);
  }

  /**
   * Evaluate signed pixel Sampson residuals and their five-coordinate Jacobian
   * for ordered paired image points. Each row differentiates both epipolar
   * incidence and normal length. Mismatched pairs, an incompatible model or
   * undefined epipolar lines throw.
   */
  export function linearizePoseResiduals(
    model: IAutoMovieRecoveryPoseModelCreation.IResult,
    first: readonly (readonly [number, number])[],
    second: readonly (readonly [number, number])[],
  ): IAutoMovieRecoveryPoseResidualsLinearize.IResult {
    return linearizeRecoveryPoseResiduals(model, first, second);
  }

  /**
   * Projects a world point into calibrated pixels.
   *
   * Camera Jacobian columns use camera-frame left rotation in radians and
   * additive translation. Point columns use world coordinates. Nonpositive
   * depth returns `null` . Unrepresentable arithmetic throws.
   */
  export function projectMapPoint(
    pose: IAutoMovieRecoveryMapPose,
    point: Readonly<AutoMovieVector3Tuple>,
    intrinsic: readonly number[],
  ): IAutoMovieRecoveryMapProjection | null {
    return projectRecoveryMapPoint(pose, point, intrinsic);
  }

  /**
   * Refines registered cameras and landmarks against fixed pixel observations.
   *
   * Keep the first pose at identity. The seed translation retains its radius.
   * Defaults to robust local least squares. Supplying feasible options selects
   * hard pixel limits. Admission failures report the requested resources and
   * available capacity. Invalid population and gauge throw.
   */
  export function refineCameraMap(
    initialPoses: readonly IAutoMovieRecoveryMapPose[],
    initialLandmarks: readonly IAutoMovieRecoveryMapLandmark[],
    intrinsics: readonly (readonly number[])[],
    policy: IAutoMovieRecoveryCameraMapPolicy,
    budget: IAutoMovieRecoveryCameraMapBudget,
    checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
    charge: AutoMovieRecoveryBudgetCallback.Charge | undefined = undefined,
    feasible?: IAutoMovieRecoveryFeasibleJointOptions | undefined,
    reportCapacity?: IAutoMovieRecoveryFeasibleReportCapacity | undefined,
  ): IAutoMovieResult<IAutoMovieRecoveryMapJointResult, IAutoMovieRecoveryError, null> {
    return refineRecoveryCameraMap(
      initialPoses,
      initialLandmarks,
      intrinsics,
      policy,
      budget,
      checkpoint,
      charge,
      feasible,
      reportCapacity,
    );
  }

  /**
   * Refines a sparse map within hard pixel-error limits.
   *
   * The first camera and seed radius stay fixed. Request lagged Lagrangian
   * curvature only with SQP acceleration. The result distinguishes
   * pixel-optimality qualification from geometry refusal. The caller decides
   * whether to retain the result.
   */
  export function refineCameraMapFeasible(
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
    return refineRecoveryCameraMapFeasible(
      initialPoses,
      initialLandmarks,
      intrinsics,
      policy,
      budget,
      options,
      checkpoint,
      charge,
      reportCapacity,
    );
  }

  /**
   * Solves original least-squares rows for one camera step.
   *
   * Supply the negative residual and a dimensionless minimum design ratio.
   * Damping acts in column-normalized coordinates. Negative damping, unresolved
   * original rank or budget overrun throws.
   */
  export function solveMapDesign(
    design: readonly (readonly number[])[],
    right: readonly number[],
    minimumRatio: number,
    damping: number,
    budget: IAutoMovieRecoveryCameraMapBudget,
  ): IAutoMovieRecoveryMapDesignFit {
    return solveRecoveryMapDesign(design, right, minimumRatio, damping, budget);
  }

  /**
   * Computes one joint step from bounded original-design blocks.
   *
   * Supply fixed gauge camera columns and three columns per landmark. Damping
   * must be nonnegative and preserves the original observability requirement.
   * Request metric retention only within admitted storage.
   */
  export function solveMapJointStep(
    blocks: readonly IAutoMovieRecoveryMapJointBlock[],
    minimumRatio: number,
    damping: number,
    budget: IAutoMovieRecoveryCameraMapBudget,
    retainMetric: boolean | undefined = undefined,
  ): IAutoMovieRecoveryMapJointStep {
    return solveRecoveryMapJointStep(
      blocks,
      minimumRatio,
      damping,
      budget,
      retainMetric,
    );
  }

  /**
   * Applies a five-coordinate update to a relative pose.
   *
   * The first three values rotate left in radians. The last two move along the
   * supplied translation tangents before normalization. Invalid dimensions or a
   * collapsed translation throw.
   */
  export function stepRelativePose(
    pose: IAutoMovieRecoveryRelativePoseStep.IPose,
    tangent: readonly (readonly [number, number, number])[],
    step: readonly number[],
  ): IAutoMovieRecoveryRelativePoseStep.IResult {
    return stepRecoveryRelativePose(pose, tangent, step);
  }

  /**
   * Group current landmark support by target view for one accepted scene
   * revision. Each retained landmark needs its original linked track. Return
   * target pairs that refer back to the current landmark order; a missing track
   * throws.
   */
  export function collectSceneSupport(
    landmarks: readonly IAutoMovieRecoveryMapLandmark[],
    tracks: ReadonlyMap<number, IAutoMovieRecoveryTrackLinkage["tracks"][number]>,
    viewCount: number,
  ): IAutoMovieRecoverySceneCandidate[][] {
    return collectRecoverySceneSupport(landmarks, tracks, viewCount);
  }

  /**
   * Completes a detached candidate scene seeded by active views zero and one.
   *
   * Fits the retained component in its fixed gauge. Observers can abort by
   * throwing. Only a qualified result can be committed.
   */
  export function completeSceneCheckpoint(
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
      | undefined = undefined,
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
    return completeRecoverySceneCheckpoint(
      initialPoses,
      initialLandmarks,
      tracks,
      charts,
      policy,
      budget,
      work,
      checkpoint,
      onProposal,
      onTrace,
      feasible,
      reportCapacity,
    );
  }

  /**
   * Retains the latest completed seed-fit report for refusals.
   *
   * Setup charges 32 linear visits. Each before phase prepays 64, and its
   * matching after phase retains one report by reference. Failed precharge
   * preserves the prior report.
   */
  export function createSceneSeedReportObserver(
    target: Pick<IAutoMovieRecoveryCameraSceneEstimate, "refusedSeedJoint">,
    work: IAutoMovieRecoverySceneWork,
    budget: IAutoMovieRecoveryCameraSceneBudget,
  ): IAutoMovieResult<RecoverySceneSeedReportObserver, IAutoMovieRecoveryError.ISceneBudget, null> {
    return createRecoverySceneSeedReportObserver(target, work, budget);
  }

  /**
   * Qualifies one landmark in the retained camera gauge.
   *
   * Requires positive depth and the pixel-error limit in every registered view.
   * Compares the largest acute supporting ray angle in degrees with the
   * parallax threshold.
   */
  export function evaluateScenePoint(
    point: readonly [number, number, number],
    observations: readonly IAutoMovieRecoveryMapObservation[],
    poses: readonly (IAutoMovieRecoveryMapPose | null)[],
    charts: readonly Pick<
      IAutoMovieRecoveryCameraChartCreation.IResult,
      "matrix"
    >[],
    policy: IAutoMovieRecoveryCameraMapPolicy,
    observe?: ((norm: number) => void) | undefined,
  ): IAutoMovieRecoveryScenePointEvaluation {
    return evaluateRecoveryScenePoint(
      point,
      observations,
      poses,
      charts,
      policy,
      observe,
    );
  }

  /**
   * Propose new landmarks and observations from the supplied registered poses.
   * Existing points receive only new positive-depth observations that meet the
   * pixel threshold. A new point must satisfy all of its available registered
   * observations. Duplicate accepted track IDs throw.
   */
  export function growSceneLandmarks(
    tracks: IAutoMovieRecoveryTrackLinkage["tracks"],
    initial: readonly IAutoMovieRecoveryMapLandmark[],
    poses: readonly (IAutoMovieRecoveryMapPose | null)[],
    charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
    policy: IAutoMovieRecoveryCameraMapPolicy,
    budget: IAutoMovieRecoveryCameraSceneBudget,
    work: IAutoMovieRecoverySceneWork,
    checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
  ): IAutoMovieResult<IAutoMovieRecoverySceneGrowth, IAutoMovieRecoveryError.IInterruption, null> {
    return growRecoverySceneLandmarks(
      tracks,
      initial,
      poses,
      charts,
      policy,
      budget,
      work,
      checkpoint,
    );
  }

  /**
   * Factor the original-design inverse metric for a gauge-fixed camera and
   * point population. Supply nonnegative damping and the original rank floor.
   * Return metric actions in the input's camera-first physical coordinate
   * order. Unresolved original rank or insufficient capacity throws.
   */
  export function factorMapMetric(
    blocks: readonly IAutoMovieRecoveryMapJointBlock[],
    minimumRatio: number,
    damping: number,
    budget: IAutoMovieRecoveryCameraMapBudget,
  ): IAutoMovieRecoveryMapMetricFit {
    return factorRecoveryMapMetric(blocks, minimumRatio, damping, budget);
  }

  /**
   * Try the nominal physical blend of the untilted and tilted steps. If it
   * violates an original row, try a larger weight supported by all rows and
   * return the resulting step or a refusal. Use the objective descent and each
   * original constraint offset in the caller's chart.
   */
  export function mixFeasibleSqpStep(
    rows: readonly IAutoMovieSimplexAtom[],
    sqp: readonly number[],
    tilted: readonly number[],
    nominal: number,
  ): IAutoMovieRecoverySqpMix {
    return mixRecoveryFeasibleSqpStep(rows, sqp, tilted, nominal);
  }

  /**
   * Admits curvature scratch and retained factors within resident and work
   * limits.
   *
   * Returns the eligible population or the fixed fallback. Malformed dimensions
   * or ceilings throw before fitting.
   */
  export function admitMapCurvature(
    cameraWidth: number,
    points: number,
    observations: number,
    baseRetained: number,
    maxResidentEntries: number,
    maxLinearEntries: number,
    charge: AutoMovieRecoveryBudgetCallback.Charge,
  ): IAutoMovieResult<IAutoMovieRecoveryCurvatureAdmission, IAutoMovieRecoveryError.ISceneBudget | IAutoMovieRecoveryError.IAdmission, null> {
    return admitRecoveryMapCurvature(
      cameraWidth,
      points,
      observations,
      baseRetained,
      maxResidentEntries,
      maxLinearEntries,
      charge,
    );
  }

  /**
   * Assemble the lagged fixed-dual curvature blocks in the original-design
   * scaled coordinates. Supply the retained point population and the qualified
   * prior row multipliers. A nonrepresentable local second derivative returns
   * `null`; mismatched diagnostics or row addresses throw.
   */
  export function assembleMapCurvature(
    state: IAutoMovieRecoveryMapState,
    intrinsics: readonly (readonly number[])[],
    policy: IAutoMovieRecoveryCameraMapPolicy,
    seed: IAutoMovieRecoveryUntiltedEstimate,
    scales: IAutoMovieRecoveryMapMetricScales,
    damping: number,
  ): IAutoMovieRecoveryMapCurvatureBlocks | null {
    return assembleRecoveryMapCurvature(
      state,
      intrinsics,
      policy,
      seed,
      scales,
      damping,
    );
  }

  /**
   * Check scalar slots for the retained joint design and optional transient
   * work. Require at least two cameras and nonnegative safe integer counts and
   * capacity. Equality fits. A refused design reports the slot demand and
   * available limit before allocation.
   */
  export function assertSceneLinearRetention(
    budget: IAutoMovieRecoveryCameraSceneBudget,
    cameras: number,
    observations: number,
    landmarks: number,
    transientEntries: number = undefined!,
  ): IAutoMovieResult<null, IAutoMovieRecoveryError.ISceneBudget> {
    return assertRecoverySceneLinearRetention(
      budget,
      cameras,
      observations,
      landmarks,
      transientEntries,
    );
  }

  /**
   * Copy the fixed diagnostic fields of a completed constrained fit into an
   * owned JSON-safe report. Preserve unavailable fields as null. Represent each
   * computed nonfinite value with its own string sentinel.
   */
  export function createFeasibleDiagnostics(
    fit: IAutoMovieRecoveryFeasibleFit<unknown>,
  ): IAutoMovieRecoveryFeasibleDiagnostics {
    return createRecoveryFeasibleDiagnostics(fit);
  }

  /**
   * Tries an affine-QP direction and at most one same-base curvature
   * correction.
   *
   * Positive baseline weights nominate the working set. All original
   * constraints and physical stationarity checks qualify the result. Unresolved
   * resources, actions or gates remain visible in the receipt.
   */
  export function createFeasibleSqpArc(
    model: IAutoMovieRecoveryFeasibleModel,
    weights: readonly number[],
    tilted: readonly number[],
    tolerance: number,
    options: IAutoMovieRecoverySqpOptions,
    charge: AutoMovieRecoveryBudgetCallback.Charge,
  ): IAutoMovieResult<IAutoMovieRecoverySqpArc, IAutoMovieRecoveryError.ISceneBudget, null> {
    return createRecoveryFeasibleSqpArc(
      model,
      weights,
      tilted,
      tolerance,
      options,
      charge,
    );
  }

  /**
   * Retain the scaled upper arrowhead factor of a point-first bundle QR. Supply
   * the independent point blocks, reduced camera block and original column
   * scales in the current chart. Returned actions take camera coordinates
   * first, then three coordinates per point.
   */
  export function createMapMetric(
    triangles: readonly (readonly (readonly number[])[])[],
    reduced: readonly (readonly number[])[],
    pointScales: readonly (readonly number[])[],
    cameraScales: readonly number[],
    budget: IAutoMovieRecoveryCameraMapBudget,
  ): IAutoMovieRecoveryMapMetric {
    return createRecoveryMapMetric(
      triangles,
      reduced,
      pointScales,
      cameraScales,
      budget,
    );
  }

  /**
   * Binds a point-first upper factor and positive scales to metric actions.
   *
   * Vectors put camera coordinates first. Sparse rows retain original column
   * order. Invalid factors, widths or unresolved actions throw. Optional
   * whitening can decline an unresolved pivot.
   */
  export function createMapTriangularMetric(
    triangles: readonly (readonly (readonly number[])[])[],
    camera: readonly (readonly number[])[],
    pointScales: readonly (readonly number[])[],
    cameraScales: readonly number[],
  ): IAutoMovieRecoveryMapTriangularMetric {
    return createRecoveryMapTriangularMetric(
      triangles,
      camera,
      pointScales,
      cameraScales,
    );
  }

  /**
   * Describe every requested view in input order using the final accepted scene
   * revision and its remaining support lists. Report registered views,
   * insufficient support, a refusal in the current revision, or a view that was
   * never attempted against that revision. Copy recorded refusal reasons.
   */
  export function describeSceneRegistration(
    result: IAutoMovieRecoveryCameraSceneEstimate,
    support: readonly (readonly IAutoMovieRecoverySceneCandidate[])[],
  ): IAutoMovieRecoverySceneRegistration[] {
    return describeRecoverySceneRegistration(result, support);
  }

  /**
   * Differentiates the current pinhole map in pixels.
   *
   * Use `null` for a six-coordinate camera, an empty tangent for a fixed camera
   * or two directions for the seed sphere. Rotations use radians. Unsupported
   * depth or arithmetic returns `null` .
   */
  export function differentiateMapProjection(
    pose: IAutoMovieRecoveryMapPose,
    point: readonly [number, number, number],
    intrinsic: readonly number[],
    tangent: readonly (readonly [number, number, number])[] | null,
  ): IAutoMovieRecoveryMapLocalCurvature | null {
    return differentiateRecoveryMapProjection(pose, point, intrinsic, tangent);
  }

  /**
   * Factor a scaled camera/point arrowhead and check whether its fixed physical
   * rows can be whitened. The result reports an admitted metric and rows, or
   * the unresolved point pivot, camera pivot or row action. Malformed shapes
   * and capacities throw.
   */
  export function factorMapCurvature(
    blocks: IAutoMovieRecoveryMapCurvatureBlocks,
    cameraScales: readonly number[],
    pointScales: readonly (readonly number[])[],
    physicalRows: readonly IAutoMovieSimplexAtom[],
  ): IAutoMovieRecoveryMapCurvatureFit {
    return factorRecoveryMapCurvature(
      blocks,
      cameraScales,
      pointScales,
      physicalRows,
    );
  }

  /**
   * Factors the original undamped design to measure local observability.
   *
   * Supply finite rows, the corresponding right-hand side, a minimum singular
   * ratio and linear limits. Unresolved rank or exceeded budgets throw.
   */
  export function factorMapDesign(
    design: readonly (readonly number[])[],
    right: readonly number[],
    minimumRatio: number,
    budget: IAutoMovieRecoveryCameraMapBudget,
  ): IAutoMovieRecoveryMapDesignFactor {
    return factorRecoveryMapDesign(design, right, minimumRatio, budget);
  }

  /**
   * Test the exact fixed first-camera gauge. Rotation must contain the
   * row-major identity and translation must contain three zeros.
   */
  export function isMapIdentityGauge(
    pose: IAutoMovieRecoveryMapPose,
  ): boolean {
    return isRecoveryMapIdentityGauge(pose);
  }

  /**
   * Bound how much stored binary64 dual weights can change the reconstructed
   * physical step and row prices. Supply validated sparse rows, their actual
   * stored weights and the returned direction. The result gives the outward
   * aggregate, minimum price and gap. A nonpositive exact simplex mass throws.
   */
  export function measureFeasibleArithmetic(
    rows: readonly IAutoMovieSimplexAtom[],
    solution: IAutoMovieSimplexMinimum,
  ): IAutoMovieRecoveryFeasibleArithmetic {
    return measureRecoveryFeasibleArithmetic(rows, solution);
  }

  /**
   * Predicts the negative change of the undamped robust model in squared
   * pixels.
   *
   * The increment lists camera coordinates before three per landmark. Invalid
   * design dimensions throw. Unrepresentable arithmetic returns `null` .
   */
  export function predictMapDecrease(
    blocks: readonly IAutoMovieRecoveryMapJointBlock[],
    gradient: readonly number[],
    increment: readonly number[],
  ): number | null {
    return predictRecoveryMapDecrease(blocks, gradient, increment);
  }

  /**
   * Reserve reporting capacity for a direct feasible checkpoint. Charge 256
   * linear visits against the scene ledger and require an exact identity first
   * pose. Return owned direction options and the reporting cap for the
   * checkpoint population.
   */
  export function prepareCheckpointReportCapacity(
    pose: IAutoMovieRecoveryMapPose,
    budget: IAutoMovieRecoveryCameraSceneBudget,
    options: IAutoMovieRecoveryFeasibleJointOptions,
    work: IAutoMovieRecoverySceneWork,
  ): IAutoMovieResult<IAutoMovieRecoveryCheckpointReporting, IAutoMovieRecoveryError, null> {
    return prepareRecoveryCheckpointReportCapacity(pose, budget, options, work);
  }

  /**
   * Admit a fixed feasible map's work and reserve its complete diagnostic
   * transfer. Omit report capacity to derive it from the fit's resident cap.
   * Charges apply through the supplied ledger callback. Capacity refusal
   * precedes solving. Malformed reporting scopes throw.
   */
  export function prepareFeasibleMapReporting(
    poses: readonly IAutoMovieRecoveryMapPose[],
    landmarks: readonly IAutoMovieRecoveryMapLandmark[],
    intrinsics: readonly (readonly number[])[],
    budget: IAutoMovieRecoveryCameraMapBudget,
    options: IAutoMovieRecoveryFeasibleJointOptions,
    charge: AutoMovieRecoveryBudgetCallback.Charge,
    capacity?: IAutoMovieRecoveryFeasibleReportCapacity,
  ): IAutoMovieResult<IAutoMovieRecoveryFeasibleMapReporting, IAutoMovieRecoveryError, null> {
    return prepareRecoveryFeasibleMapReporting(
      poses,
      landmarks,
      intrinsics,
      budget,
      options,
      charge,
      capacity,
    );
  }

  /**
   * Sizes numerical work for a fixed map with at least two cameras and six
   * points.
   *
   * The first pose must be identity. The result distinguishes pressure on
   * resident capacity, direction entries and direction work.
   */
  export function prepareFeasibleMapWork(
    initialPoses: readonly IAutoMovieRecoveryMapPose[],
    initialLandmarks: readonly IAutoMovieRecoveryMapLandmark[],
    intrinsics: readonly (readonly number[])[],
    budget: IAutoMovieRecoveryCameraMapBudget,
    options: IAutoMovieRecoveryFeasibleJointOptions,
    charge: AutoMovieRecoveryBudgetCallback.Charge,
  ): IAutoMovieResult<IAutoMovieRecoveryFeasibleMapWork, IAutoMovieRecoveryError, null> {
    return prepareRecoveryFeasibleMapWork(
      initialPoses,
      initialLandmarks,
      intrinsics,
      budget,
      options,
      charge,
    );
  }

  /**
   * Partition a scene and fit resident budget before retaining diagnostic
   * reports. Each persisted report consumes 512 scalar entries, and one more
   * report is reserved for the active report. Return the reduced scene and fit
   * capacity or a refusal detailing the reserve. Malformed limits throw.
   */
  export function prepareFeasibleReportCapacity(
    sceneEntries: number,
    fitEntries: number,
    persistedReports: number,
  ): IAutoMovieResult<IAutoMovieRecoveryFeasibleReportCapacity, IAutoMovieRecoveryError, null> {
    return prepareRecoveryFeasibleReportCapacity(
      sceneEntries,
      fitEntries,
      persistedReports,
    );
  }

  /**
   * Prepare bounded original point blocks and the gauge-fixed reduced camera
   * design. Supply finite observation rows, positive local rank limits and
   * declared linear capacity. Return original scales and the factored
   * camera/point inputs. Unresolved original directions or row mismatch throw.
   */
  export function prepareMapJointBlocks(
    blocks: readonly IAutoMovieRecoveryMapJointBlock[],
    minimumRatio: number,
    budget: IAutoMovieRecoveryCameraMapBudget,
    measureGradient: boolean,
  ): IAutoMovieRecoveryMapJointPreparation {
    return prepareRecoveryMapJointBlocks(
      blocks,
      minimumRatio,
      budget,
      measureGradient,
    );
  }

  /**
   * Copy one explicit feasible scene request before user checkpoints. Keep
   * declared budgets for the report and derive an execution budget reserving 64
   * resident entries. Charge 256 linear visits. Direction bounds must fit
   * declared scene ceilings, and lagged curvature requires acceleration.
   */
  export function prepareSceneFeasibleRouting(
    budget: IAutoMovieRecoveryCameraSceneBudget,
    options: IAutoMovieRecoveryFeasibleJointOptions,
    work: IAutoMovieRecoverySceneWork,
  ): IAutoMovieResult<IAutoMovieRecoverySceneFeasibleRouting, IAutoMovieRecoveryError.ISceneBudget, null> {
    return prepareRecoverySceneFeasibleRouting(budget, options, work);
  }

  /**
   * Reserve fit-report retention inside an admitted scene seed transaction.
   * Charge 256 linear visits, then return the routing record with reporting
   * capacity and a reduced execution budget. A refused reserve leaves the
   * previous routing assignment untouched.
   */
  export function prepareSceneReportCapacity(
    routing: IAutoMovieRecoverySceneFeasibleRouting,
    work: IAutoMovieRecoverySceneWork,
  ): IAutoMovieResult<IAutoMovieRecoverySceneFeasibleRouting, IAutoMovieRecoveryError, null> {
    return prepareRecoverySceneReportCapacity(routing, work);
  }

  /**
   * Applies a six-coordinate update to a camera-map pose.
   *
   * The first three values rotate left in radians. The remaining values
   * translate in the camera frame in current reconstruction units. Other widths
   * throw.
   */
  export function stepMapPose(
    pose: IAutoMovieRecoveryMapPose,
    step: readonly number[],
  ): IAutoMovieRecoveryMapPose {
    return stepRecoveryMapPose(pose, step);
  }

  /**
   * Apply a left rotation in radians and two translation coefficients in the
   * supplied seed tangent basis. Normalize the changed translation to the
   * current radius and return an owned pose. A collapsed direction or
   * unresolved seed chart throws.
   */
  export function stepMapSeedPose(
    pose: IAutoMovieRecoveryMapPose,
    tangent: readonly (readonly [number, number, number])[],
    step: readonly number[],
  ): IAutoMovieRecoveryMapPose {
    return stepRecoveryMapSeedPose(pose, tangent, step);
  }

  /**
   * Update damping after one selected step using its actual-to-predicted
   * decrease ratio. A missing usable agreement keeps the previous damping. The
   * returned receipt records the update and the ratio. Nonpositive current
   * damping throws.
   */
  export function updateRegularization(
    damping: number,
    actualDecrease: number,
    predictedDecrease: number | null,
  ): IAutoMovieRecoveryRegularizationUpdate {
    return updateRecoveryRegularization(
      damping,
      actualDecrease,
      predictedDecrease,
    );
  }

  /**
   * Choose strict inward margin for selected affine constraints against the
   * mixed step's physical objective descent. Return the capped value, row price
   * and nominal power ceiling. The supplied SQP norm must lie strictly between
   * zero and one.
   */
  export function chooseSqpTightening(
    rows: readonly IAutoMovieSimplexAtom[],
    selected: readonly number[],
    multipliers: readonly number[],
    mixed: readonly number[],
    sqpNorm: number,
    mixedNorm: number,
  ): IAutoMovieRecoverySqpTightening {
    return chooseRecoverySqpTightening(
      rows,
      selected,
      multipliers,
      mixed,
      sqpNorm,
      mixedNorm,
    );
  }

  /**
   * Copy a selected original affine dual estimate into fit-owned storage. A
   * null estimate returns null. The copy requires the original width, ordered
   * selected row addresses and nonnegative multipliers. Work is charged before
   * retaining it.
   */
  export function copyUntiltedEstimate(
    estimate: IAutoMovieRecoveryUntiltedEstimate | null,
    width: number,
    rowCount: number,
    charge: AutoMovieRecoveryBudgetCallback.Charge,
  ): IAutoMovieResult<IAutoMovieRecoveryUntiltedEstimate | null, IAutoMovieRecoveryError.ISceneBudget, null> {
    return copyRecoveryUntiltedEstimate(estimate, width, rowCount, charge);
  }

  /**
   * Create two coordinate directions tangent to a near-unit seed translation.
   * The first is the projection of the least-aligned axis, and the second
   * completes its orientation. A translation outside the admitted near-unit
   * gauge throws.
   */
  export function createMapTangent(
    t: readonly [number, number, number],
  ): [number, number, number][] {
    return createRecoveryMapTangent(t);
  }

  /**
   * Differentiate the seed update r·normalize(t+Bz) at its current translation,
   * holding the base radius fixed. The two supplied B columns are raw
   * three-component directions. Return two physical derivatives or null when
   * the chart shape or arithmetic is unresolved.
   */
  export function differentiateMapTangent(
    translation: readonly [number, number, number],
    tangent: readonly (readonly [number, number, number])[],
  ): [number, number, number][] | null {
    return differentiateRecoveryMapTangent(translation, tangent);
  }

  /**
   * Classify an error as a declared numerical refusal when it is a plain Error
   * with a recognized solver message prefix. Use the result in the numerical
   * proposal's catch boundary. Progress callbacks keep their own failure
   * behavior.
   */
  export function isCameraNumericalRefusal(error: unknown): boolean {
    return isRecoveryCameraNumericalRefusal(error);
  }

  /**
   * Solve the tilted direction model in a common metric chart. The first sparse
   * row is the objective gradient with zero offset. Each other row supplies an
   * inequality gradient and its original feasible slack. Return the step and
   * multipliers within the stated simplex entry, iteration and work limits.
   */
  export function solveFeasibleDirection(
    width: number,
    rows: readonly IAutoMovieSimplexAtom[],
    tolerance: number,
    budget: IAutoMovieSimplexBudget,
    charge: AutoMovieRecoveryBudgetCallback.Charge | undefined = undefined,
  ): IAutoMovieResult<IAutoMovieRecoveryFeasibleDirection, IAutoMovieRecoveryError.ISceneBudget, null> {
    return solveRecoveryFeasibleDirection(
      width,
      rows,
      tolerance,
      budget,
      charge,
    );
  }

  /**
   * Add a nonnegative charge to one scene ledger category. Joint iterations use
   * the product of the nonnegative fit and per-fit iteration limits, capped at
   * the largest safe integer. Negative or excessive charges return a refusal
   * and keep the prior ledger.
   */
  export function spendSceneWork(
    work: IAutoMovieRecoverySceneWork,
    budget: IAutoMovieRecoveryCameraSceneBudget,
    kind: AutoMovieRecoverySceneWorkKind,
    amount: number,
  ): IAutoMovieResult<null, IAutoMovieRecoveryError.ISceneBudget> {
    return spendRecoverySceneWork(work, budget, kind, amount);
  }

  /**
   * Validate the original positive column scales for a physical map metric.
   * Supply at least one camera scale and three point scales per point. A
   * missing camera scale, a mis-sized point row and a nonpositive scale throw.
   */
  export function validateMapMetricScales(
    scales: IAutoMovieRecoveryMapMetricScales,
  ): void {
    return validateRecoveryMapMetricScaleSet(scales);
  }
  /**
   * Validate a sparse physical row over a positive safe integer width. Supply
   * strictly increasing in-range integer column indices, one finite value per
   * index and a finite offset. A width below one, unpaired values and unordered
   * or out-of-range indices throw.
   */
  export function validateMapMetricRow(
    row: IAutoMovieSimplexAtom,
    width: number,
  ): void {
    return validateRecoveryMapMetricRow(row, width);
  }
  /**
   * Refines a caller-defined state under the original gates and work limits.
   *
   * Supply evaluation, retraction and commit callbacks. SQP and adaptive
   * reporting require explicit requests. Termination distinguishes convergence,
   * exhaustion and refusal.
   */
  export function refineFeasibleState<State>(
    problem: IAutoMovieRecoveryFeasibleProblem<State>,
    maxTrials: number,
    tolerance: number,
    directionBudget: IAutoMovieSimplexBudget,
    checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
    charge: AutoMovieRecoveryBudgetCallback.Charge,
    acceleration?: IAutoMovieRecoverySqpOptions,
  ): IAutoMovieResult<IAutoMovieRecoveryFeasibleFit<State>, IAutoMovieRecoveryError.IInterruption, null> {
    return refineRecoveryFeasibleState<State>(
      problem,
      maxTrials,
      tolerance,
      directionBudget,
      checkpoint,
      charge,
      acceleration,
    );
  }

  /**
   * Select a qualified trial from one unchanged optimization base. Try the
   * permitted baseline, mixed, corrected and half candidates under the
   * remaining trial limit. Return the actual chosen increment and gate report.
   * A selected trial alone carries no convergence claim.
   */
  export function selectFeasibleTrial<State>(
    problem: IAutoMovieRecoveryFeasibleProblem<State>,
    state: State,
    cost: number,
    baseline: readonly number[],
    baselineSlope: number,
    arc: IAutoMovieRecoverySqpArc | null,
    mixedSlope: number,
    remaining: number,
    trials: IAutoMovieRecoveryFeasibleTrials,
    checkpoint: AutoMovieRecoveryBudgetCallback.Checkpoint,
    charge: AutoMovieRecoveryBudgetCallback.Charge,
  ): IAutoMovieResult<IAutoMovieRecoveryFeasibleTrialSelection<State>, IAutoMovieRecoveryError.IInterruption, null> {
    return selectRecoveryFeasibleTrial<State>(
      problem,
      state,
      cost,
      baseline,
      baselineSlope,
      arc,
      mixedSlope,
      remaining,
      trials,
      checkpoint,
      charge,
    );
  }
}
