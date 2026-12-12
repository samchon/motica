import type {
  AutoMovieHumanoidBone,
  IAutoMovieCollisionResponse,
  IAutoMovieCombinePhysicalMassProperties,
  IAutoMovieCompileImpactEffects,
  IAutoMovieCompiledEffect,
  IAutoMovieConfigurePhysicalJointMotor,
  IAutoMovieContactReceipt,
  IAutoMovieDerivePhysicalActuators,
  IAutoMovieDerivePhysicalProfile,
  IAutoMovieDistributePhysicalSupportWrench,
  IAutoMovieFootfallPattern,
  IAutoMovieImpact,
  IAutoMovieImpactBodyState,
  IAutoMovieLinearizePhysicalTargetRows,
  IAutoMovieMeasurePhysicalJointLimits,
  IAutoMovieMeasurePhysicalMotionConstraint,
  IAutoMovieModel,
  IAutoMovieMotionGeometry,
  IAutoMoviePhysicalContactBinding,
  IAutoMoviePhysicalContactBindingRows,
  IAutoMoviePhysicalContactSupportRows,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalCoupledTargetFit,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalGravityTorques,
  IAutoMoviePhysicalHandoff,
  IAutoMoviePhysicalHullFaces,
  IAutoMoviePhysicalHullMass,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalJointEffort,
  IAutoMoviePhysicalJointMotorCommand,
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePhysicalShapeHull,
  IAutoMoviePhysicalShapeNearest,
  IAutoMoviePhysicalShapePairContact,
  IAutoMoviePhysicalShapeSurfaceAnchor,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMoviePhysicalSupportRootDrop,
  IAutoMoviePhysicalTargetInterval,
  IAutoMoviePlanPhysicalContactTargets,
  IAutoMoviePlanPhysicalFloorSupportTargets,
  IAutoMoviePlanPhysicalRootSupportTargets,
  IAutoMoviePlanPhysicalSupportTargets,
  IAutoMoviePose,
  IAutoMoviePoses,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMoviePrimitiveShape,
  IAutoMoviePrincipalTensorFrame,
  IAutoMovieProjectPhysicalSupportReach,
  IAutoMovieQuaternion,
  IAutoMovieRecoilPush,
  IAutoMovieRecordPhysicalContact,
  IAutoMovieResolvePhysicalSupportRedundancy,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSampleContactSurfaceResponse,
  IAutoMovieSamplePhysicalRecoveryGoal,
  IAutoMovieSamplePhysicalRecoverySupport,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieSkeleton,
  IAutoMovieSolvePhysicalArticulationTargets,
  IAutoMovieSolvePhysicalChainTarget,
  IAutoMovieSolvePhysicalCompliantContacts,
  IAutoMovieSolvePhysicalTargetStep,
  IAutoMovieStepPlanner,
  IAutoMovieSuggestCollisionResponse,
  IAutoMovieTrackPhysicalBalanceTargets,
  IAutoMovieVector3,
  IAutoMovieWarmPhysicalSupportTargets,
} from "@automovie/interface";

import {
  solveDenseActiveSet as solveDenseActiveSetInternal,
} from "../internal/active-set-solver/solveDenseActiveSet";
import {
  solveXpbdDualActiveSet as solveXpbdDualActiveSetInternal,
} from "../internal/active-set-solver/solveXpbdDualActiveSet";
import {
  prepareLinearizePhysicalSeparation as prepareLinearizePhysicalSeparationInternal,
} from "../internal/compliant-contact/prepareLinearizePhysicalSeparation";
import {
  prepareSolvePhysicalCompliantContacts as prepareSolvePhysicalCompliantContactsInternal,
} from "../internal/compliant-contact/prepareSolvePhysicalCompliantContacts";
import {
  prepareSolveHullSegment,
} from "../internal/convex-hull/physical-hull/prepareSolveHullSegment";
import {
  readPhysicalShapeHull,
} from "../internal/convex-hull/physical-hull/readPhysicalShapeHull";
import {
  preparePhysicalShapeBounds as bindShapeBounds,
} from "../internal/physical-bounds/preparePhysicalShapeBounds";
import {
  preparePhysicalShapeBoundsFromFrame as bindShapeBoundsFromFrame,
} from "../internal/physical-bounds/preparePhysicalShapeBoundsFromFrame";
import {
  preparePhysicalShapeBoundsLowest as bindShapeBoundsLowest,
} from "../internal/physical-bounds/preparePhysicalShapeBoundsLowest";
import {
  preparePhysicalShapeBoundsLowestFromParent as bindShapeBoundsLowestFromParent,
} from "../internal/physical-bounds/preparePhysicalShapeBoundsLowestFromParent";
import {
  admitPhysicalContactBindings as admitPhysicalContactBindingsInternal,
} from "../internal/physical-contact-recording/admitPhysicalContactBindings";
import {
  physicalContactBindingRows as physicalContactBindingRowsInternal,
} from "../internal/physical-contact-recording/physicalContactBindingRows";
import {
  prepareCollectPhysicalContacts as prepareCollectPhysicalContactsInternal,
} from "../internal/physical-contact-recording/prepareCollectPhysicalContacts";
import {
  preparePhysicalContactHooks as preparePhysicalContactHooksInternal,
} from "../internal/physical-contact-recording/preparePhysicalContactHooks";
import {
  prepareRecordPhysicalContact as prepareRecordPhysicalContactInternal,
} from "../internal/physical-contact-recording/prepareRecordPhysicalContact";
import {
  prepareSampleContactSurfaceResponse as prepareSampleContactSurfaceResponseInternal,
} from "../internal/physical-contact-recording/prepareSampleContactSurfaceResponse";
import {
  prepareSamplePhysicalContactEvents as prepareSamplePhysicalContactEventsInternal,
} from "../internal/physical-contact-recording/prepareSamplePhysicalContactEvents";
import {
  readXpbdManifolds as readXpbdManifoldsInternal,
} from "../internal/physical-contact-recording/readXpbdManifolds";
import {
  recordPhysicalContact as recordPhysicalContactInternal,
} from "../internal/physical-contact-recording/recordPhysicalContact";
import type {
  IPhysicalContactTrackingBody,
} from "../internal/physical-contact-tracking/IPhysicalContactTrackingBody";
import type {
  prepareTrackPhysicalCoupledTargets,
} from "../internal/physical-contact-tracking/prepareTrackPhysicalCoupledTargets";
import {
  physicalHullFacesErode as physicalHullFacesErodeInternal,
} from "../internal/physical-hull-erosion/physicalHullFacesErode";
import {
  preparePhysicalHullErode as preparePhysicalHullErodeInternal,
} from "../internal/physical-hull-erosion/preparePhysicalHullErode";
import {
  preparePhysicalHullSegment as preparePhysicalHullSegmentInternal,
} from "../internal/physical-hull-erosion/preparePhysicalHullSegment";
import {
  compileImpactEffects as compileImpactEffectsInternal,
} from "../internal/physical-impact/compileImpactEffects";
import {
  impulseToRecoilPush as impulseToRecoilPushInternal,
} from "../internal/physical-impact/impulseToRecoilPush";
import {
  prepareImpactRecoil as prepareImpactRecoilInternal,
} from "../internal/physical-impact/prepareImpactRecoil";
import {
  resolveImpact as resolveImpactInternal,
} from "../internal/physical-impact/resolveImpact";
import {
  suggestCollisionResponse as suggestCollisionResponseInternal,
} from "../internal/physical-impact/suggestCollisionResponse";
import {
  physicalJointChain as physicalJointChainInternal,
} from "../internal/physical-joint-actuation/physicalJointChain";
import {
  physicalJointEffort as physicalJointEffortInternal,
} from "../internal/physical-joint-actuation/physicalJointEffort";
import {
  prepareAccumulatePhysicalMotorTorques as prepareAccumulatePhysicalMotorTorquesInternal,
} from "../internal/physical-joint-actuation/prepareAccumulatePhysicalMotorTorques";
import {
  prepareConfigurePhysicalJointMotor as prepareConfigurePhysicalJointMotorInternal,
} from "../internal/physical-joint-actuation/prepareConfigurePhysicalJointMotor";
import {
  preparePhysicalGravityTorques as preparePhysicalGravityTorquesInternal,
} from "../internal/physical-joint-actuation/preparePhysicalGravityTorques";
import {
  preparePhysicalJointMotorCommand as preparePhysicalJointMotorCommandInternal,
} from "../internal/physical-joint-actuation/preparePhysicalJointMotorCommand";
import {
  prepareProjectPhysicalJointVelocity as prepareProjectPhysicalJointVelocityInternal,
} from "../internal/physical-joint-actuation/prepareProjectPhysicalJointVelocity";
import {
  copyPhysicalTarget as copyPhysicalTargetInternal,
} from "../internal/physical-joint-targets/copyPhysicalTarget";
import {
  prepareLimitPhysicalSwingTwist as prepareLimitPhysicalSwingTwistInternal,
} from "../internal/physical-joint-targets/prepareLimitPhysicalSwingTwist";
import {
  prepareLinearizePhysicalInterval as prepareLinearizePhysicalIntervalInternal,
} from "../internal/physical-joint-targets/prepareLinearizePhysicalInterval";
import {
  prepareLinearizePhysicalTargetRows as prepareLinearizePhysicalTargetRowsInternal,
} from "../internal/physical-joint-targets/prepareLinearizePhysicalTargetRows";
import {
  prepareMeasurePhysicalJointLimits as prepareMeasurePhysicalJointLimitsInternal,
} from "../internal/physical-joint-targets/prepareMeasurePhysicalJointLimits";
import {
  preparePhysicalJointRelativeRotation as preparePhysicalJointRelativeRotationInternal,
} from "../internal/physical-joint-targets/preparePhysicalJointRelativeRotation";
import {
  prepareProjectPhysicalJointRotation as prepareProjectPhysicalJointRotationInternal,
} from "../internal/physical-joint-targets/prepareProjectPhysicalJointRotation";
import {
  prepareRebasePhysicalTargets as prepareRebasePhysicalTargetsInternal,
} from "../internal/physical-joint-targets/prepareRebasePhysicalTargets";
import {
  prepareSetPhysicalTargetJointRotation as prepareSetPhysicalTargetJointRotationInternal,
} from "../internal/physical-joint-targets/prepareSetPhysicalTargetJointRotation";
import {
  prepareSolvePhysicalArticulationTargets as prepareSolvePhysicalArticulationTargetsInternal,
} from "../internal/physical-joint-targets/prepareSolvePhysicalArticulationTargets";
import {
  prepareSolvePhysicalChainTarget as prepareSolvePhysicalChainTargetInternal,
} from "../internal/physical-joint-targets/prepareSolvePhysicalChainTarget";
import {
  solvePhysicalTargetStep as solvePhysicalTargetStepInternal,
} from "../internal/physical-joint-targets/solvePhysicalTargetStep";
import {
  prepareBindPhysicalKinematicFrame as prepareBindPhysicalKinematicFrameInternal,
} from "../internal/physical-kinematic-frame/prepareBindPhysicalKinematicFrame";
import {
  prepareCreatePhysicalKinematicFrame as prepareCreatePhysicalKinematicFrameInternal,
} from "../internal/physical-kinematic-frame/prepareCreatePhysicalKinematicFrame";
import type {
  IPhysicalRestBone,
} from "../internal/physical-mass-properties/IPhysicalRestBone";
import {
  centerOfMass as centerOfMassInternal,
} from "../internal/physical-mass-properties/centerOfMass";
import {
  combineMassProperties as combineMassPropertiesInternal,
} from "../internal/physical-mass-properties/combineMassProperties";
import {
  deriveCenterOfMass as deriveCenterOfMassInternal,
} from "../internal/physical-mass-properties/deriveCenterOfMass";
import {
  hullFacesMass as hullFacesMassInternal,
} from "../internal/physical-mass-properties/hullFacesMass";
import {
  hullMass as hullMassInternal,
} from "../internal/physical-mass-properties/hullMass";
import {
  physicalModelRestTransforms as physicalModelRestTransformsInternal,
} from "../internal/physical-mass-properties/physicalModelRestTransforms";
import {
  physicalPrincipalAxes as physicalPrincipalAxesInternal,
} from "../internal/physical-mass-properties/physicalPrincipalAxes";
import {
  preparePhysicalJointInertia as preparePhysicalJointInertiaInternal,
} from "../internal/physical-mass-properties/preparePhysicalJointInertia";
import {
  primitiveCentroid as primitiveCentroidInternal,
} from "../internal/physical-mass-properties/primitiveCentroid";
import {
  primitiveVolume as primitiveVolumeInternal,
} from "../internal/physical-mass-properties/primitiveVolume";
import {
  prepareMeasurePhysicalMotionConstraint as measurePhysicalMotionConstraint,
} from "../internal/physical-motion-measurement/prepareMeasurePhysicalMotionConstraint";
import type {
  IPhysicalAuthoredCenterResult,
} from "../internal/physical-ownership/IPhysicalAuthoredCenterResult";
import {
  prepareAdvancePhysicalOwnership as prepareAdvancePhysicalOwnershipInternal,
} from "../internal/physical-ownership/prepareAdvancePhysicalOwnership";
import {
  preparePhysicalAuthoredCenter as preparePhysicalAuthoredCenterInternal,
} from "../internal/physical-ownership/preparePhysicalAuthoredCenter";
import type {
  IShapeContact,
} from "../internal/physical-pair-contact/IShapeContact";
import {
  prepareShapeContact as prepareShapeContactInternal,
} from "../internal/physical-pair-contact/prepareShapeContact";
import {
  prepareShapePairContact as prepareShapePairContactInternal,
} from "../internal/physical-pair-contact/prepareShapePairContact";
import {
  readShapePairContact as readShapePairContactInternal,
} from "../internal/physical-pair-contact/readShapePairContact";
import {
  admitPhysicalPointBounds as admitPhysicalPointBoundsInternal,
} from "../internal/physical-point-bounds/admitPhysicalPointBounds";
import {
  preparePhysicalPointProjection as prepareAuthoredPhysicalPointProjection,
} from "../internal/physical-point-bounds/preparePhysicalPointProjection";
import {
  admitMotionGeometry as admitMotionGeometryInternal,
} from "../internal/physical-profile/admitMotionGeometry";
import {
  attachPhysicalProfileHulls as attachPhysicalProfileHullsInternal,
} from "../internal/physical-profile/attachPhysicalProfileHulls";
import {
  derivePhysicalActuators as derivePhysicalActuatorsInternal,
} from "../internal/physical-profile/derivePhysicalActuators";
import {
  derivePhysicalModelJoints as derivePhysicalModelJointsInternal,
} from "../internal/physical-profile/derivePhysicalModelJoints";
import {
  derivePhysicalProfile as derivePhysicalProfileInternal,
} from "../internal/physical-profile/derivePhysicalProfile";
import {
  isPhysicalProfilePairExcluded as isPhysicalProfilePairExcludedInternal,
} from "../internal/physical-profile/isPhysicalProfilePairExcluded";
import {
  prepareIsPhysicalPairExcluded as prepareIsPhysicalPairExcludedInternal,
} from "../internal/physical-profile/prepareIsPhysicalPairExcluded";
import {
  prepareSupportFootprint as prepareSupportFootprintInternal,
} from "../internal/physical-profile/prepareSupportFootprint";
import {
  rerootPhysicalProfile as rerootPhysicalProfileInternal,
} from "../internal/physical-profile/rerootPhysicalProfile";
import {
  validatePhysicalProfile as validatePhysicalProfileInternal,
} from "../internal/physical-profile/validatePhysicalProfile";
import {
  physicalRecoveryLifted as physicalRecoveryLiftedInternal,
} from "../internal/physical-recovery-steps/physicalRecoveryLifted";
import {
  physicalRecoveryRequested as physicalRecoveryRequestedInternal,
} from "../internal/physical-recovery-steps/physicalRecoveryRequested";
import {
  physicalRecoveryStepRecord as physicalRecoveryStepRecordInternal,
} from "../internal/physical-recovery-steps/physicalRecoveryStepRecord";
import {
  physicalRecoverySwing as physicalRecoverySwingInternal,
} from "../internal/physical-recovery-steps/physicalRecoverySwing";
import {
  preparePhysicalRecoveryLimbSwing as preparePhysicalRecoveryLimbSwingInternal,
} from "../internal/physical-recovery-steps/preparePhysicalRecoveryLimbSwing";
import {
  prepareRetimePhysicalRecoveryStep as prepareRetimePhysicalRecoveryStepInternal,
} from "../internal/physical-recovery-steps/prepareRetimePhysicalRecoveryStep";
import {
  prepareSamplePhysicalRecoveryGoal as prepareSamplePhysicalRecoveryGoalInternal,
} from "../internal/physical-recovery-steps/prepareSamplePhysicalRecoveryGoal";
import {
  prepareSamplePhysicalRecoverySupport as prepareSamplePhysicalRecoverySupportInternal,
} from "../internal/physical-recovery-steps/prepareSamplePhysicalRecoverySupport";
import {
  resolvePhysicalRecoveryStep as resolvePhysicalRecoveryStepInternal,
} from "../internal/physical-recovery-steps/resolvePhysicalRecoveryStep";
import {
  preparePhysicalShapeContactFeature as preparePhysicalShapeContactFeatureInternal,
} from "../internal/physical-shape-manifold/preparePhysicalShapeContactFeature";
import {
  preparePhysicalShapeContactManifold as preparePhysicalShapeContactManifoldInternal,
} from "../internal/physical-shape-manifold/preparePhysicalShapeContactManifold";
import {
  readPhysicalShapeContactManifold as readPhysicalShapeContactManifoldInternal,
} from "../internal/physical-shape-manifold/readPhysicalShapeContactManifold";
import {
  physicalShapeCore as physicalShapeCoreInternal,
} from "../internal/physical-shape-reads/physicalShapeCore";
import {
  prepareInPhysicalFloorBounds as prepareInPhysicalFloorBoundsInternal,
} from "../internal/physical-shape-reads/prepareInPhysicalFloorBounds";
import {
  preparePhysicalJointPoint as preparePhysicalJointPointInternal,
} from "../internal/physical-shape-reads/preparePhysicalJointPoint";
import {
  preparePhysicalShapeGjkSupport as preparePhysicalShapeGjkSupportInternal,
} from "../internal/physical-shape-reads/preparePhysicalShapeGjkSupport";
import {
  preparePhysicalShapeNearest as preparePhysicalShapeNearestInternal,
} from "../internal/physical-shape-reads/preparePhysicalShapeNearest";
import {
  preparePhysicalShapeSpan as preparePhysicalShapeSpanInternal,
} from "../internal/physical-shape-reads/preparePhysicalShapeSpan";
import {
  preparePhysicalShapeSupport as preparePhysicalShapeSupportInternal,
} from "../internal/physical-shape-reads/preparePhysicalShapeSupport";
import {
  preparePhysicalShapeSupportingNormal as preparePhysicalShapeSupportingNormalInternal,
} from "../internal/physical-shape-reads/preparePhysicalShapeSupportingNormal";
import {
  preparePhysicalShapeSurfaceAnchor as preparePhysicalShapeSurfaceAnchorInternal,
} from "../internal/physical-shape-reads/preparePhysicalShapeSurfaceAnchor";
import {
  preparePhysicalSupportPoint as preparePhysicalSupportPointInternal,
} from "../internal/physical-shape-reads/preparePhysicalSupportPoint";
import {
  preparePhysicalShapeFaceContact as bindPhysicalShapeFaceContact,
} from "../internal/physical-shape/face-contact/preparePhysicalShapeFaceContact";
import {
  physicalShapeGjkCast as castPhysicalShapeGjk,
} from "../internal/physical-shape/gjk/physicalShapeGjkCast";
import {
  physicalShapeGjkWitness as readPhysicalShapeGjkWitness,
} from "../internal/physical-shape/gjk/physicalShapeGjkWitness";
import {
  preparePhysicalShapeGjk as bindPhysicalShapeGjk,
} from "../internal/physical-shape/gjk/preparePhysicalShapeGjk";
import {
  preparePhysicalShapeGjkAdmitted as bindPhysicalShapeGjkAdmitted,
} from "../internal/physical-shape/gjk/preparePhysicalShapeGjkAdmitted";
import {
  preparePhysicalShapeGjkPair as bindPhysicalShapeGjkPair,
} from "../internal/physical-shape/gjk/preparePhysicalShapeGjkPair";
import {
  preparePhysicalShapeGjkSolid as bindPhysicalShapeGjkSolid,
} from "../internal/physical-shape/gjk/preparePhysicalShapeGjkSolid";
import {
  preparePhysicalShapeNormal as bindPhysicalShapeNormal,
} from "../internal/physical-shape/normal/preparePhysicalShapeNormal";
import {
  preparePhysicalShapePairDistance as bindPhysicalShapePairDistance,
} from "../internal/physical-shape/pair/preparePhysicalShapePairDistance";
import {
  readPhysicalShapeWires,
} from "../internal/physical-shape/pair/readPhysicalShapeWires";
import {
  prepareFiniteFaceDistance as bindFiniteFaceDistance,
} from "../internal/physical-shape/query/prepareFiniteFaceDistance";
import {
  preparePhysicalShapeDistanceRead,
} from "../internal/physical-shape/query/preparePhysicalShapeDistanceRead";
import type {
  prepareReadPhysicalScene,
} from "../internal/physical-simulation/prepareReadPhysicalScene";
import {
  admitPhysicalSupportPattern as admitPhysicalSupportPatternInternal,
} from "../internal/physical-support-planning/admitPhysicalSupportPattern";
import {
  preparePhysicalContactSupportGoals as preparePhysicalContactSupportGoalsInternal,
} from "../internal/physical-support-planning/preparePhysicalContactSupportGoals";
import {
  preparePhysicalContactSupportRows as preparePhysicalContactSupportRowsInternal,
} from "../internal/physical-support-planning/preparePhysicalContactSupportRows";
import {
  preparePhysicalSupportRootDrop as preparePhysicalSupportRootDropInternal,
} from "../internal/physical-support-planning/preparePhysicalSupportRootDrop";
import {
  preparePlanPhysicalContactTargets as preparePlanPhysicalContactTargetsInternal,
} from "../internal/physical-support-planning/preparePlanPhysicalContactTargets";
import {
  preparePlanPhysicalFloorSupportTargets as preparePlanPhysicalFloorSupportTargetsInternal,
} from "../internal/physical-support-planning/preparePlanPhysicalFloorSupportTargets";
import {
  preparePlanPhysicalRootSupportTargets as preparePlanPhysicalRootSupportTargetsInternal,
} from "../internal/physical-support-planning/preparePlanPhysicalRootSupportTargets";
import {
  preparePlanPhysicalSupportTargets as preparePlanPhysicalSupportTargetsInternal,
} from "../internal/physical-support-planning/preparePlanPhysicalSupportTargets";
import {
  projectPhysicalSupportReach as projectPhysicalSupportReachInternal,
} from "../internal/physical-support-planning/projectPhysicalSupportReach";
import {
  prepareResolvePhysicalSupportRedundancy as prepareResolvePhysicalSupportRedundancyInternal,
} from "../internal/physical-support-redundancy/prepareResolvePhysicalSupportRedundancy";
import {
  prepareWarmPhysicalSupportTargets as prepareWarmPhysicalSupportTargetsInternal,
} from "../internal/physical-support-redundancy/prepareWarmPhysicalSupportTargets";
import {
  distributePhysicalSupportWrench as distributePhysicalSupportWrenchInternal,
} from "../internal/physical-support-wrench/distributePhysicalSupportWrench";
import {
  preparePhysicalRootExternal as preparePhysicalRootExternalInternal,
} from "../internal/physical-target-tracking/preparePhysicalRootExternal";
import {
  preparePhysicalRootTransitions as preparePhysicalRootTransitionsInternal,
} from "../internal/physical-target-tracking/preparePhysicalRootTransitions";
import {
  prepareTrackPhysicalBalanceTargets as prepareTrackPhysicalBalanceTargetsInternal,
} from "../internal/physical-target-tracking/prepareTrackPhysicalBalanceTargets";
import {
  prepareTrackPhysicalContactTargets as prepareTrackPhysicalContactTargetsInternal,
} from "../internal/physical-target-tracking/prepareTrackPhysicalContactTargets";
import {
  prepareTrackPhysicalRootSupportTargets as prepareTrackPhysicalRootSupportTargetsInternal,
} from "../internal/physical-target-tracking/prepareTrackPhysicalRootSupportTargets";
import type {
  AutoMovieEnginePhysicalBalanceTypes,
} from "./AutoMovieEnginePhysicalBalanceTypes";
import type {
  AutoMovieEnginePhysicalJointChart,
} from "./AutoMovieEnginePhysicalJointChart";
import type {
  AutoMovieEnginePhysicalTargetInterval,
} from "./AutoMovieEnginePhysicalTargetInterval";
import type {
  AutoMovieEnginePhysicsContactTypes,
} from "./AutoMovieEnginePhysicsContactTypes";
import type {
  AutoMovieEnginePhysicsGjkTypes,
} from "./AutoMovieEnginePhysicsGjkTypes";
import type {
  AutoMovieEnginePhysicsPairDistanceTypes,
} from "./AutoMovieEnginePhysicsPairDistanceTypes";
import type {
  AutoMovieEnginePhysicsTrackingTypes,
} from "./AutoMovieEnginePhysicsTrackingTypes";
import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdJoint } from "./AutoMovieEngineXpbdJoint";
import type { AutoMovieEngineXpbdWorld } from "./AutoMovieEngineXpbdWorld";
import type {
  IAutoMovieEnginePhysicalBinding,
} from "./IAutoMovieEnginePhysicalBinding";

/** Neutral contact, mass and support geometry operations. */
export namespace AutoMovieEnginePhysics {
  /** One inequality row `a x <= b` in a dense active-set problem. */
  export interface ISolveDenseActiveSetRow {
    /** The row coefficients, one per variable. */
    a: readonly number[];
    /** The row bound. */
    b: number;
  }

  /** A positive-definite quadratic program with inequality rows. */
  export interface ISolveDenseActiveSetProblem {
    /** Symmetric positive-definite objective matrix, row by row. */
    quadratic: readonly (readonly number[])[];
    /** The objective's linear term h in `-h^T x`. */
    linear: readonly number[];
    /** The inequality rows. */
    rows: readonly ISolveDenseActiveSetRow[];
  }

  /** One sparse row `a x = value` or `a x >= value`. */
  export interface ISolveXpbdDualActiveSetRow {
    /** Variable indexes read by the row. */
    indices: number[];
    /** Coefficients aligned with `indices`. */
    weights: number[];
    /** The row's right side. */
    value: number;
  }

  /** A strictly convex diagonal quadratic program. */
  export interface ISolveXpbdDualActiveSetProblem {
    /** Positive objective diagonal. */
    diagonal: number[];
    /** The objective's linear term. */
    linear: number[];
    /** Equality rows. */
    equalities: ISolveXpbdDualActiveSetRow[];
    /** Inequality rows. */
    inequalities: ISolveXpbdDualActiveSetRow[];
    /** Violated inequalities to try first, usually the previous active set. */
    prefer: readonly number[];
  }

  /** The minimizer and inequalities active at it. */
  export interface ISolveXpbdDualActiveSetResult {
    /** The minimizer. */
    primal: number[];
    /** Active inequality indexes. */
    active: number[];
  }

  /** A frozen contact side used by a separation linearization. */
  export interface IPhysicalSeparationSide {
    /** Unit world normal from the first collider toward the second. */
    normal: IAutoMovieVector3;
    /** Separation at the linearized pose, metres. */
    separation: number;
    /** Frozen patch witnesses. */
    witnesses: IPhysicalSeparationWitness[];
  }

  /** A frozen witness point in each collider's local frame. */
  export interface IPhysicalSeparationWitness {
    /** First witness in the first bone frame, metres. */
    localA: IAutoMovieVector3;
    /** Second witness in the second bone frame, metres. */
    localB: IAutoMovieVector3;
    /** Second witness less first at the linearized pose, world metres. */
    difference: IAutoMovieVector3;
  }
  /**
   * Prepare a signed distance reader for two admitted shapes.
   *
   * Each pose places its shape's local transform in the world frame. The
   * result is the least signed distance from either shape's wires to the
   * opposite solid, less the wire's radius, in metres. A negative result
   * measures wire penetration. A sphere uses its centre and a capsule its
   * axis with their respective radii. Box and hull edges use zero radius.
   * Supply the best distance from preceding pairs to read only a lower
   * minimum. The reader returns that distance if neither shape reduces it.
   */
  export function preparePhysicalShapePairDistance(
    shapeA: IAutoMoviePhysicalShape,
    shapeB: IAutoMoviePhysicalShape,
  ): (
    poseA: IAutoMovieRigidTransform,
    poseB: IAutoMovieRigidTransform,
    best?: number,
  ) => number {
    return bindPhysicalShapePairDistance(shapeA, shapeB);
  }

  /**
   * The wire frame of one shape: a sphere's centre and a capsule's axis widened
   * by their radius, a box's and a hull's edges widened by nothing. A hull's
   * edges are kept per point list.
   *
   * @param shape The shape.
   * @returns Its wire frame, shape-local metres.
   */
  export function physicalShapePairDistanceWires(
    shape: IAutoMoviePhysicalShape,
  ): AutoMovieEnginePhysicsPairDistanceTypes.IWires {
    /*
     * The wire frame of one shape: a sphere's centre and a capsule's axis widened
     * by their radius, a box's and a hull's edges widened by nothing. A hull's
     * edges are kept per point list.
     * @param shape The shape.
     * @returns Its wire frame, shape-local metres.
     */
    return readPhysicalShapeWires(shape);
  }

  /**
   * Read the outward unit normal of a collider at a point of its surface.
   * Spheres use the radial direction, capsules use their nearest axis point,
   * and boxes and hulls use the smooth maximum of their face planes. The
   * fallback applies when the radius or axis offset has no length.
   *
   * @param frame The segment pose.
   * @param shape The collider.
   * @param point The surface point in the frame.
   * @param fallback The direction used when the normal has no direction.
   * @returns The outward unit normal.
   */
  export function preparePhysicalShapeNormal(
    shape: IAutoMoviePhysicalShape,
  ): (
    frame: IAutoMovieRigidTransform,
  ) => (
    point: IAutoMovieVector3,
    fallback: IAutoMovieVector3,
  ) => IAutoMovieVector3 {
    return bindPhysicalShapeNormal(shape);
  }

  /**
   * Read the outward normal of a collider's supporting plane at a point of its
   * surface that lies nearest a preferred direction.
   *
   * A plane through a point of a convex solid's surface leaves the solid behind
   * it only when its outward normal lies in the solid's normal cone at that
   * point (Rockafellar 1970, Convex Analysis, section 23). The cone is one
   * face's normal inside a face, the arc between two faces' normals on a ridge,
   * and the spherical polygon of the faces about a corner. On a sphere's or a
   * capsule's rounded surface it is the one radial normal. A rigid flat face
   * rests on the solid at the point only in such a plane, so this is the normal
   * a flat face laid there takes with the least turn from the preferred one.
   *
   * The preferred direction is returned unchanged where it already lies in the
   * cone. Otherwise the cone's element of greatest dot product with it is
   * returned. Where no plane through the point supports the collider (a point
   * off its surface), the preferred direction is returned as given. Unlike
   * {@link AutoMovieEnginePhysics.preparePhysicalShapeNormal}, whose smooth maximum leans off a face near a
   * ridge, the normal returned here always supports the collider.
   *
   * @param pose The collider's parent pose, world metres.
   * @param shape The collider.
   * @param point The point of its surface, world metres.
   * @param preferred The preferred outward direction, world, unit length.
   * @returns The supporting plane's outward unit normal, world frame.
   */
  export function preparePhysicalShapeSupportingNormal(
    shape: IAutoMoviePhysicalShape,
  ): (
    pose: IAutoMovieRigidTransform,
    point: IAutoMovieVector3,
    preferred: IAutoMovieVector3,
  ) => IAutoMovieVector3 {
    return preparePhysicalShapeSupportingNormalInternal(shape);
  }
  /** Measure unsigned distance in metres to an origin-centred local XZ rectangle. */
  export function prepareFiniteFaceDistance(
    halfWidth: number,
    halfDepth: number,
  ): (point: IAutoMovieVector3) => number {
    return bindFiniteFaceDistance(halfWidth, halfDepth);
  }
  /**
   * Prepare segment distance against one admitted shape.
   *
   * The parent pose places the shape's local transform in the world frame.
   * Bind that pose once to read multiple world segments at the same placement.
   */
  export function preparePhysicalShapeSegmentDistance(
    shape: IAutoMoviePhysicalShape,
  ): (pose: IAutoMovieRigidTransform) => SegmentDistance {
    return preparePhysicalShapeDistanceRead(shape);
  }

  /**
   * Read the signed distance from a world segment to the placed shape.
   *
   * The result is in metres, negative on overlap. Optional nonnegative radii
   * correspond to `a` and `b` in metres. They interpolate linearly and are
   * subtracted from the point distance before selecting the minimum.
   */
  export type SegmentDistance = (
    a: IAutoMovieVector3,
    b: IAutoMovieVector3,
    taper?: readonly [number, number],
  ) => number;

  /**
   * Read the exact world-axis bounds of an admitted shape.
   *
   * @param pose Parent pose in world metres and an admitted unit rotation.
   * @param shape Admitted local shape geometry and transform, in metres.
   * @returns Fresh world-axis minimum and maximum coordinates.
   */
  export function preparePhysicalShapeBounds(
    shape: IAutoMoviePhysicalShape,
  ): (pose: IAutoMovieRigidTransform) => IAutoMoviePhysicalShapeBounds.IResult {
    return bindShapeBounds(shape);
  }

  /** The reader of the exact minimum world Y of an admitted placed shape. */
  export function preparePhysicalShapeBoundsLowest(
    shape: IAutoMoviePhysicalShape,
  ): (pose: IAutoMovieRigidTransform) => number {
    return bindShapeBoundsLowest(shape);
  }

  /** Return the exact minimum world Y from the parent's Y and rotation. */
  export function preparePhysicalShapeBoundsLowestFromParent(
    shape: IAutoMoviePhysicalShape,
  ): (
    parentY: number,
    parentRotation: IAutoMovieRigidTransform["rotation"],
  ) => number {
    return bindShapeBoundsLowestFromParent(shape);
  }

  /** Read exact bounds from an already composed shape frame. */
  export function preparePhysicalShapeBoundsFromFrame(
    shape: IAutoMoviePhysicalShape,
  ): (
    center: IAutoMovieVector3,
    rotation: IAutoMovieRigidTransform["rotation"],
    takeHullPoint?: (point: IAutoMovieVector3) => void,
  ) => IAutoMoviePhysicalShapeBounds.IResult {
    return bindShapeBoundsFromFrame(shape);
  }

  /**
   * Read the admitted faces, vertices and radii of a convex hull shape.
   *
   * @param shape A convex-hull collider.
   * @returns Its faces, vertices and bounding radii.
   */
  export function physicalShapeHull(
    shape: IAutoMoviePhysicalShapeHull,
  ): IAutoMoviePhysicalHullFaces.IHull {
    /*
     * The hull of a convex-hull shape: the one built with its record, or, for a
     * record that carries none, the faces of its points computed directly.
     * @param shape A shape of kind `hull`.
     * @returns Its faces, vertices and bounding radii.
     */
    return readPhysicalShapeHull(shape);
  }

  /**
   * Find the lowest signed contact witness of a placed shape over a bounded
   * face outline. Clearance is measured along face-local +Y; concave boundaries
   * and either outline winding are preserved.
   *
   * Prepare a face outline for repeated shape placements. The column direction
   * is expressed in face space and has nonzero Y. Its default follows the face
   * normal. A terrain owning world-horizontal bounds can pass its local world
   * vertical instead, preserving the same boundary at every height.
   *
   * @param face The face pose.
   * @param outline The bounded face outline in face-local metres.
   * @param column The face-space direction of the contact columns.
   * @returns The face's prepared shape binder or the outline geometry that
   *   prevented its construction. Sampling an admitted shape gives its
   *   selected witness and signed clearance, or `undefined` when separated.
   */
  export function preparePhysicalShapeFaceContact(
    face: IAutoMovieRigidTransform,
    outline: readonly IAutoMovieVector3[],
    column?: IAutoMovieVector3,
  ): ReturnType<typeof bindPhysicalShapeFaceContact> {
    return bindPhysicalShapeFaceContact(face, outline, column);
  }
  /**
   * Build the touching patch between two convex colliders along a known normal.
   *
   * @param poseA The first shape's parent pose, world metres.
   * @param shapeA The first shape.
   * @param poseB The second shape's parent pose, world metres.
   * @param shapeB The second shape.
   * @param normal Unit world normal from the first shape toward the second.
   * @param band Depth below a support plane still counted as touching, metres.
   * @returns The patch points in hull order; empty for crossing edges.
   */
  export function preparePhysicalShapeContactManifold(
    shapeA: IAutoMoviePhysicalShape,
    shapeB: IAutoMoviePhysicalShape,
    band: number,
  ): (
    poseA: IAutoMovieRigidTransform,
    poseB: IAutoMovieRigidTransform,
    normal: IAutoMovieVector3,
  ) => AutoMovieEnginePhysicsContactTypes.IPoint[] {
    return preparePhysicalShapeContactManifoldInternal(shapeA, shapeB, band);
  }

  /** A collider's support feature at the given pose and direction. */
  export function preparePhysicalShapeContactFeature(
    shape: IAutoMoviePhysicalShape,
    band: number,
  ): (
    pose: IAutoMovieRigidTransform,
    direction: IAutoMovieVector3,
  ) => IAutoMovieVector3[] {
    return preparePhysicalShapeContactFeatureInternal(shape, band);
  }

  /** Intersect two support features along their known contact normal. */
  export function readPhysicalShapeContactManifold(
    band: number,
    first: readonly IAutoMovieVector3[],
    second: readonly IAutoMovieVector3[],
    normal: IAutoMovieVector3,
  ): AutoMovieEnginePhysicsContactTypes.IPoint[] {
    return readPhysicalShapeContactManifoldInternal(
      band,
      first,
      second,
      normal,
    );
  }

  /**
   * Prepare a signed-distance query for live ordered cores and radii.
   *
   * The optional floor is inclusive. The reader can stop as soon as
   * its lower endpoint reaches the floor or its upper endpoint falls below
   * it. A missing or zero seed starts at the first vertex pair.
   * Pass a previous axis explicitly when the pair order and frame agree.
   *
   * @param floor Clearance in metres, or omit it to use the GJK gap stop.
   * @returns A reader of two solids and an optional B-to-A seed direction.
   */
  export function preparePhysicalShapeGjk(
    floor?: number,
  ): (
    a: AutoMovieEnginePhysicsGjkTypes.ISolid,
    b: AutoMovieEnginePhysicsGjkTypes.ISolid,
    axis?: IAutoMovieVector3,
  ) => AutoMovieEnginePhysicsGjkTypes.IBound {
    return bindPhysicalShapeGjk(floor);
  }

  /**
   * Prepare signed-distance queries over solids admitted once.
   *
   * `admit` checks a solid's core and radius once, so a fixed obstacle or a
   * posed core queried against many others is not scanned again per query.
   * `query` runs the same cold certified GJK as `preparePhysicalShapeGjk` and
   * returns the same bounds. JoltPhysics 7f019b7,
   * `Jolt/Geometry/GJKClosestPoint.h`, `GetClosestPoints`.
   *
   * @param floor Clearance in metres, or omit it to use the GJK gap stop.
   * @returns Admission and query readers sharing one exact arithmetic.
   */
  export function preparePhysicalShapeGjkAdmitted(
    floor?: number,
  ): AutoMovieEnginePhysicsGjkTypes.IAdmittedQueries {
    return bindPhysicalShapeGjkAdmitted(floor);
  }

  /**
   * Prepare the local geometry and inclusive clearance floor of a fixed pair.
   *
   * Read at two parent poses in a common frame, with an optional B-to-A seed.
   * The bounds cover the composed rigid placements in metres. Each read owns
   * its simplex and proof axis.
   */
  export function preparePhysicalShapeGjkPair(
    a: IAutoMoviePhysicalShape,
    b: IAutoMoviePhysicalShape,
    floor?: number,
  ): AutoMovieEnginePhysicsGjkTypes.PlacedPairBounds {
    return bindPhysicalShapeGjkPair(a, b, floor);
  }

  /**
   * Estimate the nonnegative distance and a witness on the second solid.
   *
   * The cold simplex starts with A(-Y) and B(+Y). The witness can lie inside
   * the second solid at overlap. The stopping tolerance is in metres.
   */
  export function physicalShapeGjkWitness(
    a: AutoMovieEnginePhysicsGjkTypes.Support,
    b: AutoMovieEnginePhysicsGjkTypes.Support,
    tolerance: number,
  ): IPhysicalShapeGjkWitnessResult {
    return readPhysicalShapeGjkWitness(a, b, tolerance);
  }

  /**
   * A placed shape as a solid: a sphere's centre, a capsule's axis ends, a
   * box's corners or a hull's vertices in the world, widened by the sphere's or
   * the capsule's radius.
   *
   * @param shape The fixed local shape.
   * @returns A solid reader at a parent pose in world metres.
   */
  export function preparePhysicalShapeGjkSolid(
    shape: IAutoMoviePhysicalShape,
  ): (pose: IAutoMovieRigidTransform) => AutoMovieEnginePhysicsGjkTypes.ISolid {
    return bindPhysicalShapeGjkSolid(shape);
  }

  /**
   * A placed shape's support mapping read in its own frame, for the
   * support-mapped queries (`physicalShapeGjkWitness`): each direction is
   * turned into the shape's frame and one support point taken there (a box by
   * the direction's signs, a capsule from its nearer axis end, a hull by one
   * scan), so no vertex is placed in the world until it is the answer, unlike
   * `preparePhysicalShapeGjkSolid`, which places every vertex. JoltPhysics 7f019b7,
   * `Jolt/Geometry/ConvexSupport.h`, `TransformedConvexObject`.
   *
   * @param shape The fixed local shape.
   * @returns A support reader at a parent pose, including the widening radius.
   */
  export function preparePhysicalShapeGjkSupport(
    shape: IAutoMoviePhysicalShape,
  ): (
    pose: IAutoMovieRigidTransform,
  ) => AutoMovieEnginePhysicsGjkTypes.Support {
    return preparePhysicalShapeGjkSupportInternal(shape);
  }

  /**
   * The solid a shape sweeps between two placements, as a convex hull: both
   * placements' core points, widened by the larger radius and by a further
   * margin, the most any point of the shape strays from the straight chord
   * between its two places over the motion.
   *
   * @param from The shape at one end.
   * @param to The same shape at the other end, in the same frame.
   * @param stray The margin, metres, not negative.
   * @returns The cast.
   */
  export function physicalShapeGjkCast(
    from: AutoMovieEnginePhysicsGjkTypes.ISolid,
    to: AutoMovieEnginePhysicsGjkTypes.ISolid,
    stray: number,
  ): AutoMovieEnginePhysicsGjkTypes.ISolid {
    /*
     * The solid a shape sweeps between two placements, as a convex hull: both
     * placements' core points, widened by the larger radius and by a further
     * margin, the most any point of the shape strays from the straight chord
     * between its two places over the motion.
     * @param from The shape at one end.
     * @param to The same shape at the other end, in the same frame.
     * @param stray The margin, metres, not negative.
     * @returns The cast.
     */
    return castPhysicalShapeGjk(from, to, stray);
  }

  /** Reads the declared center of mass or derives it from primitive solids. */
  export function centerOfMass(
    model: IAutoMovieModel,
  ): IAutoMovieVector3 | null {
    return centerOfMassInternal(model);
  }

  /** Derives a model's volume-weighted center of mass from primitive solids. */
  export function deriveCenterOfMass(
    model: IAutoMovieModel,
  ): IAutoMovieVector3 | null {
    return deriveCenterOfMassInternal(model);
  }

  /** Combines rigid-part mass and inertia properties in one frame. */
  export function combineMassProperties(
    parts: readonly IAutoMovieCombinePhysicalMassProperties.IPart[],
  ): IAutoMovieCombinePhysicalMassProperties.IPart {
    return combineMassPropertiesInternal(parts);
  }

  /** Returns a primitive's geometric centroid in its local frame. */
  export function primitiveCentroid(
    shape: IAutoMoviePrimitiveShape,
  ): IAutoMovieVector3 {
    return primitiveCentroidInternal(shape);
  }

  /** Returns the analytic solid volume of a primitive in cubic metres. */
  export function primitiveVolume(shape: IAutoMoviePrimitiveShape): number {
    return primitiveVolumeInternal(shape);
  }

  /** Computes the volume, centroid and principal inertia of a convex hull. */
  export function hullFacesMass(
    hull: IAutoMoviePhysicalHullFaces.IHull,
  ): IAutoMoviePhysicalHullMass.IResult {
    return hullFacesMassInternal(hull);
  }

  /** Builds a convex hull from points and computes its mass properties. */
  export function hullMass(
    points: readonly IAutoMovieVector3[],
  ): IAutoMoviePhysicalHullMass.IResult {
    return hullMassInternal(points);
  }

  /** Computes signed distance and witnesses between two convex shapes. */
  export function prepareShapePairContact(
    shapeA: IAutoMoviePhysicalShape,
    shapeB: IAutoMoviePhysicalShape,
  ): (
    poseA: IAutoMovieRigidTransform,
    poseB: IAutoMovieRigidTransform,
  ) => IAutoMoviePhysicalShapePairContact {
    return prepareShapePairContactInternal(shapeA, shapeB);
  }

  /** The shape's fixed geometry for convex pair contact readings. */
  export function prepareShapeContact(
    source: IAutoMoviePhysicalShape,
  ): IShapeContact {
    return prepareShapeContactInternal(source);
  }

  /** Signed contact of two prepared shapes at their current parent poses. */
  export function readShapePairContact(
    a: IShapeContact,
    b: IShapeContact,
    poseA: IAutoMovieRigidTransform,
    poseB: IAutoMovieRigidTransform,
    placedBounds?: readonly [
      IAutoMoviePhysicalShapeBounds.IResult,
      IAutoMoviePhysicalShapeBounds.IResult,
    ],
  ): IAutoMoviePhysicalShapePairContact {
    return readShapePairContactInternal(a, b, poseA, poseB, placedBounds);
  }

  /**
   * Projects the support shapes of one limb onto the floor plane.
   *
   * Poses come from a lookup callback, a list of the profile's segment
   * bodies or fixed world transforms by bone.
   */
  export function prepareSupportFootprint(
    profile: IAutoMoviePhysicalProfile,
    limb: IAutoMovieFootfallPattern["limbs"][number],
    floor: number,
  ): (
    poses: AutoMovieEnginePhysicalBalanceTypes.PoseSource,
  ) => IAutoMovieVector3[] {
    return prepareSupportFootprintInternal(profile, limb, floor);
  }

  /**
   * Admit geometry and observed frames without borrowing the native mass/tree
   * contract. Every collider still has a solid shape, material, local frame and
   * known joint carriers.
   */
  export function admitMotionGeometry(
    geometry: IAutoMovieMotionGeometry,
  ): ReturnType<typeof admitMotionGeometryInternal> {
    return admitMotionGeometryInternal(geometry);
  }

  /**
   * A profile whose hull shapes each carry their hull, built once here so that
   * every later query reads it.
   *
   * @param profile A profile, possibly stored without its derived hulls.
   * @returns A copy whose hull shapes carry a hull, the others unchanged.
   */
  export function attachPhysicalProfileHulls(
    profile: IAutoMoviePhysicalProfile,
  ): IAutoMoviePhysicalProfile {
    return attachPhysicalProfileHullsInternal(profile);
  }

  /**
   * Build a physical provider from primitive parts, density and explicit joint
   * declarations. Imported geometry requires a caller-supplied segment
   * override. Non-box primitives use conservative box colliders unless
   * spherical/capsular scale is uniform. Mass is analytic volume times density.
   * Spheres use solid sphere inertia; other primitives use their bounding-box
   * inertia approximation. Aggregation uses the parallel-axis theorem.
   * Overrides replace entire segments.
   */
  export function derivePhysicalProfile(
    model: IAutoMovieModel,
    options: IAutoMovieDerivePhysicalProfile.IOptions,
  ): IAutoMoviePhysicalProfile {
    return derivePhysicalProfileInternal(model, options);
  }

  /**
   * Collect every range, reference, mass and tree defect before simulation.
   * This gate never repairs inputs. Mass/centre comparisons allow 1e-8 relative
   * floating-point accumulation; length is in metres. Reference searches and
   * ancestor walks can be quadratic in the declared segment/joint population.
   */
  export function validatePhysicalProfile(
    profile: IAutoMoviePhysicalProfile,
  ): string[] {
    return validatePhysicalProfileInternal(profile);
  }

  /**
   * Project both bodies' world inverse inertia tensors onto each joint axis,
   * giving relative-rotation inertia.
   */
  export function preparePhysicalJointInertia(
    child: AutoMovieEngineXpbdBody,
    parent?: AutoMovieEngineXpbdBody,
  ): (frame: IAutoMovieQuaternion) => IAutoMovieVector3 {
    return preparePhysicalJointInertiaInternal(child, parent);
  }

  /**
   * The principal moments and axes of a symmetric 3x3 inertia tensor, by a
   * Jacobi diagonalization of the tensor divided by its largest entry, so the
   * stopping criterion compares dimensionless numbers at any SI scale.
   *
   * The moments come back in ascending order with their axes as a right-handed
   * rotation from the principal frame to the tensor's frame. The input rows are
   * modified in place.
   *
   * @param tensor Three rows of three finite numbers, symmetric, kg m² or any
   *   one unit; modified in place.
   * @returns The ascending principal moments in the tensor's unit and the
   *   rotation whose columns are their axes.
   * @throws {Error} When every entry is zero.
   */
  export function physicalPrincipalAxes(
    source: readonly (readonly number[])[],
  ): IAutoMoviePrincipalTensorFrame {
    return physicalPrincipalAxesInternal(source);
  }

  /**
   * Neutral bone transforms in the model frame, using the same unscaled rest FK
   * as pose resolution.
   */
  export function physicalModelRestTransforms(
    model: IAutoMovieModel,
  ): IPhysicalRestBone[] {
    return physicalModelRestTransformsInternal(model);
  }

  /**
   * Locate the actual joint anchor even when a primitive's bone origin is its
   * solid centre.
   */
  export function preparePhysicalJointPoint(
    profile: IAutoMoviePhysicalProfile,
    bone: string,
  ): (
    targets: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ) => IAutoMovieVector3 {
    return preparePhysicalJointPointInternal(profile, bone);
  }

  /**
   * Parent-frame to child-frame rotation of one joint in a pose record, as the
   * native motor owner reads it.
   */
  export function preparePhysicalJointRelativeRotation(
    joint: IAutoMoviePhysicalJoint,
  ): (
    poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ) => IAutoMovieRigidTransform["rotation"] {
    return preparePhysicalJointRelativeRotationInternal(joint);
  }

  /**
   * Own sample/pose containers before replacing their fields. Metric vector
   * values remain borrowed immutable inputs until replaced.
   */
  export function copyPhysicalTarget(
    source: IAutoMovieSamplePhysicalTarget.IResult,
  ): IAutoMovieSamplePhysicalTarget.IResult {
    return copyPhysicalTargetInternal(source);
  }

  /**
   * Admit a relative joint rotation to the joint's one admitted set. A ball
   * joint gated by swing and twist (`range`) is admitted on that gate, the set
   * the range-of-motion gate and the take's range verdict read: the bone's
   * rest-relative rotation in its own frame (`basis q basis^-1`) brought into
   * the range (`swingTwistRange.project`: its direction back along its great
   * circle from rest to the region's radius there, its twist clamped to its
   * interval), closed form. In the range's own chart the set is convex, the
   * unit disc of directions times the twist interval (`swingTwistRange.chart`),
   * and the projection clamps each factor; no box applies, the clinical angles
   * being readings of such a joint, not limits. A joint declaring a sequential
   * chart (`order`) is admitted in it (`AutoMovieEnginePhysicalJointChart`):
   * each Tait-Bryan angle clamped into its free axis's range, a locked one held
   * at zero. Otherwise the solver's independent twist coordinates, 2
   * atan(q.axis / w) per free axis: with positive quaternion w, each free
   * coordinate is 2 atan(q.axis / w); locked coordinates require a zero
   * numerator. This projects that coordinate box, rather than claiming a
   * nearest rotation in geodesic distance. At a half turn the finite Rodrigues
   * representation stops within 1e-12 radians.
   */
  export function prepareProjectPhysicalJointRotation(
    joint: IAutoMoviePhysicalJoint,
  ): (
    rotation: IAutoMovieRigidTransform["rotation"],
  ) => IAutoMovieRigidTransform["rotation"] {
    return prepareProjectPhysicalJointRotationInternal(joint);
  }

  /**
   * Apply one admitted parent-joint-relative rotation to its declared
   * descendant tree, preserving every rigid anchor. Motor targets are mutable
   * working copies, never solved bodies.
   */
  export function prepareSetPhysicalTargetJointRotation(
    joint: IAutoMoviePhysicalJoint,
    descendants: readonly string[],
  ): (
    targets: Readonly<Record<string, IAutoMovieRigidTransform>>,
    relative: IAutoMovieRigidTransform["rotation"],
  ) => Record<string, IAutoMovieRigidTransform> {
    return prepareSetPhysicalTargetJointRotationInternal(joint, descendants);
  }

  /**
   * Rigidly carry a copied articulation from its reference root into a declared
   * root frame, preserving every relative joint transform and fixed anchor.
   */
  export function prepareRebasePhysicalTargets(
    root: string,
  ): (
    targets: Readonly<Record<string, IAutoMovieRigidTransform>>,
    pose: IAutoMovieRigidTransform,
  ) => Record<string, IAutoMovieRigidTransform> {
    return prepareRebasePhysicalTargetsInternal(root);
  }

  /**
   * The same articulated tree held from another segment: every joint on the
   * path from the old root to the new one is inverted, so the new root is the
   * fixed base of a fixed-pivot solve and the old root moves through the
   * inverted joints.
   *
   * Inverting a joint swaps its parent and child with their frames and mirrors
   * each axis range to `[-maximum, -minimum]`. This is exact for the solvers'
   * coordinates: a relative rotation is `normalize(tan(a_x / 2), tan(a_y / 2),
   * tan(a_z / 2), 1)` and its inverse negates the three vector parts, so the
   * inverted joint's coordinates are the negated originals and every ROM limit
   * is kept.
   *
   * @param profile An admitted fixed-pivot tree.
   * @param root The segment to hold.
   * @returns The rerooted profile, sharing every unchanged joint and segment.
   */
  export function rerootPhysicalProfile(
    profile: IAutoMoviePhysicalProfile,
    root: string,
  ): IAutoMovieResult<IAutoMoviePhysicalProfile, IAutoMoviePhysicalSimulationError, IAutoMoviePhysicalProfile | null> {
    return rerootPhysicalProfileInternal(profile, root);
  }

  /**
   * The vertices of a convex hull of a point set shrunk inward by a depth,
   * searching its hull afresh (see `physicalHullFacesErode`).
   *
   * @param points The hull's shape-local points, metres, spanning a volume.
   * @param depth The inward offset, metres; below the hull's `depth` about its
   *   centre, so the eroded solid keeps a volume.
   * @returns The eroded solid's vertices in the points' frame.
   * @throws {Error} When the depth leaves no volume.
   */
  export function preparePhysicalHullErode(
    points: readonly IAutoMovieVector3[],
  ): (depth: number) => IAutoMovieVector3[] {
    return preparePhysicalHullErodeInternal(points);
  }

  /**
   * The vertices of a convex hull shrunk inward by a depth: every face plane
   * moves inward by `depth`, and the eroded solid is what remains behind all of
   * them.
   *
   * A vertex of the eroded solid is the meeting point of three moved planes
   * that lies behind every other moved plane, so each triple of faces is solved
   * by Cramer's rule and kept when it does.
   *
   * @param hull The hull, built once with its shape, spanning a volume.
   * @param depth The inward offset, metres; below the hull's `depth` about its
   *   centre, so the eroded solid keeps a volume.
   * @returns The eroded solid's vertices in the points' frame.
   * @throws {Error} When the depth leaves no volume.
   */
  export function physicalHullFacesErode(
    hull: IAutoMoviePhysicalHullFaces.IHull,
    depth: number,
  ): IAutoMovieVector3[] {
    return physicalHullFacesErodeInternal(hull, depth);
  }

  /**
   * The unit parameter of the point of a segment nearest a convex hull, or
   * deepest inside it, in the hull's own frame.
   *
   * Apart, the nearest pair of a hull and a segment is the point of their
   * Minkowski difference nearest the origin, which the Gilbert-Johnson-Keerthi
   * iteration finds exactly for two polytopes: each step adds the difference's
   * support point against the current nearest point and keeps the face of the
   * simplex nearest the origin (Ericson's region tests), and the segment
   * parameter is the barycentric mix of the simplex's segment ends. Once the
   * difference reaches within the hull's tolerance of the origin, the segment
   * meets the hull, and its deepest point minimises the greatest face plane
   * distance along it: a convex piecewise linear function of the parameter,
   * whose least value the walk along its upper envelope reaches exactly. A
   * segment that only grazes the hull within the tolerance takes the
   * iteration's parameter: that of its nearest point, or of the origin's
   * barycentric mix when a tetrahedron of the difference holds the origin.
   *
   * @param hull The hull, built once with its shape, spanning a volume.
   * @param a The segment's start, at parameter 0, in the same frame.
   * @param b Its end, at parameter 1.
   * @returns The parameter in [0, 1].
   * @throws {Error} When the points span no volume.
   */
  export function preparePhysicalHullFacesSegment(
    hull: IAutoMoviePhysicalHullFaces.IHull,
  ): (a: IAutoMovieVector3, b: IAutoMovieVector3) => number {
    return prepareSolveHullSegment(hull);
  }

  /**
   * The parameter of the deepest point of a segment inside a convex hull of a
   * point set, searching its hull afresh (see `AutoMovieEnginePhysics.preparePhysicalHullFacesSegment`).
   *
   * @param points The hull's shape-local points, metres, spanning a volume.
   * @param a The segment's start, at parameter 0, in the same frame.
   * @param b Its end, at parameter 1.
   * @returns The parameter in [0, 1].
   * @throws {Error} When the points span no volume.
   */
  export function preparePhysicalHullSegment(
    points: readonly IAutoMovieVector3[],
  ): (a: IAutoMovieVector3, b: IAutoMovieVector3) => number {
    return preparePhysicalHullSegmentInternal(points);
  }

  /**
   * Prepare a surface witness reader for world segments.
   *
   * The parent pose places the shape's local transform in the world frame.
   * Coincident segment ends query a point. Optional nonnegative radii in metres
   * interpolate from the first end to the second and reduce the point distance
   * before minimization. A bare segment on a sphere's centre or a capsule's
   * axis uses the shape's local X direction for the normal.
   */
  export function preparePhysicalShapeNearest(
    shape: IAutoMoviePhysicalShape,
    taper?: readonly [number, number],
  ): (
    pose: IAutoMovieRigidTransform,
    a: IAutoMovieVector3,
    b: IAutoMovieVector3,
  ) => IAutoMoviePhysicalShapeNearest.IResult {
    return preparePhysicalShapeNearestInternal(shape, taper);
  }

  /**
   * The interval an admitted shape covers along a world direction: the lowest
   * and highest projections of its points onto a unit axis, metres from the
   * world origin. The shape is placed by its parent pose composed with its own
   * transform.
   *
   * @param pose The shape's parent pose, world metres.
   * @param shape The shape.
   * @param axis A unit direction, world frame.
   * @returns The low and high projections, metres along the axis.
   */
  export function preparePhysicalShapeSpan(
    shape: IAutoMoviePhysicalShape,
  ): (
    pose: IAutoMovieRigidTransform,
    axis: IAutoMovieVector3,
  ) => readonly [number, number] {
    return preparePhysicalShapeSpanInternal(shape);
  }

  /**
   * A collider's core points, in its own frame: the points whose convex hull,
   * grown by the shape's rounding, is the shape. A hull's vertices and a box's
   * corners exactly, with no rounding; a sphere's centre and a capsule's axis
   * ends, grown by their radius.
   *
   * @param shape The collider.
   * @returns The core points, in the shape's own frame.
   */
  export function physicalShapeCore(
    shape: IAutoMoviePhysicalShape,
  ): IAutoMovieVector3[] {
    return physicalShapeCoreInternal(shape);
  }

  /**
   * A convex collider's support point: its world point farthest along a
   * direction, `s(d) = argmax_{p in S} p . d`, the mapping GJK and EPA query a
   * convex solid through (Gilbert, Johnson and Keerthi 1988; van den Bergen
   * 2003, "Collision Detection in Interactive 3D Environments", ch. 4).
   *
   * A sphere's is its centre plus its radius along the direction; a capsule's
   * the axis end farther along it plus the radius; a box's the corner whose
   * signs match the direction's in the box frame; a hull's the vertex of
   * greatest dot product. A zero direction returns the shape's centre.
   *
   * @param pose The shape's parent pose, world metres.
   * @param shape The shape.
   * @param direction A world direction; its length is not used.
   * @returns The support point, world metres.
   */
  export function preparePhysicalShapeSupport(
    shape: IAutoMoviePhysicalShape,
  ): (
    pose: IAutoMovieRigidTransform,
    direction: IAutoMovieVector3,
  ) => IAutoMovieVector3 {
    return preparePhysicalShapeSupportInternal(shape);
  }

  /**
   * A collider's exact support surface in a specified bone-local outward
   * direction. Capsule ties select the segment midpoint rather than an
   * arbitrary cap; boxes select the face centre on tied coordinates; hulls
   * select the mean of the tied vertices.
   */
  export function preparePhysicalShapeSurfaceAnchor(
    shape: IAutoMoviePhysicalShape,
  ): (
    pose: IAutoMovieRigidTransform,
    normal: IAutoMovieVector3,
  ) => IAutoMoviePhysicalShapeSurfaceAnchor.IResult {
    return preparePhysicalShapeSurfaceAnchorInternal(shape);
  }

  /**
   * Resolve an authored support point from its owning bone, including rigs
   * without a separate foot bone.
   */
  export function preparePhysicalSupportPoint(
    localPoint?: IAutoMovieVector3,
  ): (pose: IAutoMovieRigidTransform) => IAutoMovieVector3 {
    return preparePhysicalSupportPointInternal(localPoint);
  }

  /**
   * Evaluate one frame's coupled and ordinary relationships against the same
   * pre-binding snapshot. Geometric receipts retain null impulse.
   */
  export function prepareBindPhysicalKinematicFrame(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    geometry: IAutoMoviePreparePhysicalGeometry.IQueries,
    profiles?: Record<string, IAutoMoviePhysicalProfile>,
    coupling?: IAutoMovieEnginePhysicalBinding.ICoupledTargetRun,
  ): (
    step: number,
    frame: IAutoMoviePhysicalFrame,
    previous: IAutoMoviePhysicalFrame | undefined,
  ) => IAutoMovieResult<IBindPhysicalKinematicFrameResult, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> {
    return prepareBindPhysicalKinematicFrameInternal(
      input,
      geometry,
      profiles,
      coupling,
    );
  }

  /** One frame bound to its targets, with what the binding found. */
  export interface IBindPhysicalKinematicFrameResult {
    /** The bound frame. */
    frame: IAutoMoviePhysicalFrame;

    /** The bound contacts' receipts, one per id, in the bindings' order. */
    contacts: IAutoMovieContactReceipt[];

    /** The coupled groups' reports, when this step has any. */
    fits?: IAutoMoviePhysicalCoupledTargetFit.IConverged[];
  }

  /**
   * Authored state remains first-class and uses finite differences only for
   * reported velocities.
   */
  export function prepareCreatePhysicalKinematicFrame(
    input: IAutoMoviePhysicalSimulationInput.IInput,
  ): (step: number) => IAutoMoviePhysicalFrame {
    return prepareCreatePhysicalKinematicFrameInternal(input);
  }

  /**
   * Size declared actuators from the entire neutral downstream load about each
   * joint. The parallel-axis term includes equipment and small coordinate
   * carriers without altering physical masses. These are control assumptions,
   * not muscle measurements. Active gains use an isotropic upper bound on the
   * neutral subtree tensor: bending a downstream limb can move its load off the
   * neutral twist axis. Passive damping uses directional inertia and has no
   * preferred rest angle.
   */
  export function derivePhysicalActuators(
    segments: readonly IAutoMoviePhysicalSegment[],
    joints: readonly IAutoMoviePhysicalJoint[],
    options: IAutoMovieDerivePhysicalActuators.IOptions,
  ): IAutoMoviePhysicalJoint[] {
    return derivePhysicalActuatorsInternal(segments, joints, options);
  }

  /**
   * Map actual rig-local clinical axes and degree limits into physical joint
   * frames.
   */
  export function derivePhysicalModelJoints(
    model: IAutoMovieModel,
    segments: readonly IAutoMoviePhysicalSegment[],
    actuator: IAutoMovieDerivePhysicalActuators.IOptions,
  ): IAutoMoviePhysicalJoint[] {
    return derivePhysicalModelJointsInternal(model, segments, actuator);
  }

  /**
   * A joint rotation brought inside its clinical swing-twist limit (Baerlocher
   * and Boulic 2001, "Parametrization and range of motion of the
   * ball-and-socket joint", The Visual Computer 17(7)).
   *
   * The rotation splits as `q = swing * twist`: the twist is the rotation about
   * the twist axis `a` with the same projection, `twist = normalize(w, (v . a)
   * a)`, and the swing is `q * twist^-1`, a rotation about an axis
   * perpendicular to `a`. The twist angle is clamped into its range. The
   * swing's rotation vector has components `u` and `v` about the two swing
   * axes; outside the quadrant's ellipse `(u / U)^2 + (v / V)^2 <= 1`, with `U`
   * and `V` the range ends on the vector's side, it is scaled back onto the
   * ellipse along its own direction. The limited rotation is the limited swing
   * times the limited twist; a rotation inside the limit is returned as given.
   *
   * @param limit The joint's swing-twist limit.
   * @param rotation The joint frame's relative rotation.
   * @returns The limited rotation.
   */
  export function prepareLimitPhysicalSwingTwist(
    limit: IAutoMoviePhysicalJoint.ISwingTwist,
  ): (rotation: IAutoMovieQuaternion) => IAutoMovieQuaternion {
    return prepareLimitPhysicalSwingTwistInternal(limit);
  }

  /**
   * Freeze only strictly violated inequality rows for finite-difference probes.
   * Exact one-sided boundaries remain free to depart into slack; equal finite
   * sides use one signed row selected to match the current nonlinear error.
   * Nonlinear merit remains clamped separately.
   */
  export function prepareLinearizePhysicalInterval(
    minimum?: number,
    maximum?: number,
  ): (value: number) => (probe: number) => number[] {
    return prepareLinearizePhysicalIntervalInternal(minimum, maximum);
  }

  /**
   * Freeze local witnesses once and differentiate only rows affected by the
   * probed joint subtree. Every row remains present, including invariant self
   * distances.
   */
  export function prepareLinearizePhysicalTargetRows(
    rows: readonly IAutoMovieLinearizePhysicalTargetRows.IRows[],
  ): (
    accepted: IAutoMoviePoses,
  ) => (probe: IAutoMoviePoses, moved?: readonly string[]) => number[] {
    return prepareLinearizePhysicalTargetRowsInternal(rows);
  }

  /**
   * Measure every native angular constraint from displayed bone frames. A ball
   * joint gated by swing and twist (`range`) is measured on that gate, the set
   * its projection admits (`AutoMovieEnginePhysics.prepareProjectPhysicalJointRotation`): the swing (`x`)
   * past the region's radius on its great circle and the twist (`y`) past its
   * interval, radians, the third entry zero. A joint that declares a sequential
   * chart (`order`) is read in it, as the solver admits it
   * (`AutoMovieEnginePhysics.prepareProjectPhysicalJointRotation`): each Tait-Bryan angle of the chart's
   * reading (`AutoMovieEnginePhysicalJointChart.nearest`) against its free
   * axis's range, a locked axis's, with the turn that reading leaves about it,
   * against zero; a pose the solver admitted then reads within its limits.
   * Otherwise free-axis limits use the wrapped twist projection 2
   * atan2(q.axis,q.w). Locked coordinates use 2 asin(q.axis), avoiding a false
   * pi error when another free axis is at a half turn. Results are radians;
   * native numerical tolerance belongs to the caller, rather than being
   * subtracted from the measurement.
   */
  export function prepareMeasurePhysicalJointLimits(
    joint: IAutoMovieMotionGeometry["joints"][number] &
      Pick<AutoMovieEnginePhysicalJointChart.IJoint, "order"> &
      Pick<IAutoMoviePhysicalJoint, "range">,
  ): (
    parent: IAutoMovieRigidTransform,
    child: IAutoMovieRigidTransform,
  ) => IAutoMovieMeasurePhysicalJointLimits.IResult {
    return prepareMeasurePhysicalJointLimitsInternal(joint);
  }

  /**
   * Measure authored endpoint, separation and bend promises from displayed bone
   * frames. No clinical catalogue, species, actor or screenplay window is
   * selected here. A missing frame, coincident ray or zero-length angle refuses
   * the audit instead of turning an undefined measurement into a passing zero.
   */
  export function prepareMeasurePhysicalMotionConstraint(
    constraint: IAutoMovieMeasurePhysicalMotionConstraint.IConstraint,
  ): (
    states: Readonly<Record<string, IAutoMoviePhysicalSegmentState>>,
    t: number,
  ) => number {
    return measurePhysicalMotionConstraint(constraint);
  }

  /**
   * Counter actual downstream gravitational moments through the same bounded
   * joint motors. Joints arrive in postorder, so one mass/first-moment
   * accumulation includes every attachment in linear work. This is feed-forward
   * actuator demand, not an additional unbounded force or a change to any
   * physical mass or gravity.
   */
  export function preparePhysicalGravityTorques(
    profile: IAutoMoviePhysicalProfile,
    order: readonly number[],
    links: readonly IAutoMovieEnginePhysicalBinding.ILink[],
    gravity: IAutoMovieVector3,
  ): (
    segments: readonly AutoMovieEngineXpbdBody[],
  ) => IAutoMoviePhysicalGravityTorques.IResult {
    return preparePhysicalGravityTorquesInternal(
      profile,
      order,
      links,
      gravity,
    );
  }

  /**
   * Read a proximal-to-distal actuator path from an admitted tree. The fixed
   * root has no incoming actuator and is omitted.
   */
  export function physicalJointChain(
    profile: IAutoMoviePhysicalProfile,
    bone: string,
  ): string[] {
    return physicalJointChainInternal(profile, bone);
  }

  /**
   * Effective tracking fraction of one joint motor at one native tick.
   *
   * An explicit per-joint override replaces the body's effort. A joint in a
   * moving recovery limb also takes the balance policy's joint fraction. If
   * the current tick is strictly before the child's softening deadline, the
   * joint effort is further multiplied by the declared compliance fraction.
   */
  export function physicalJointEffort(
    input: IAutoMoviePhysicalJointEffort.IInput,
  ): number {
    return physicalJointEffortInternal(input);
  }

  /**
   * The bounded quaternion PD command of one joint for the solver's implicit
   * velocity motors.
   *
   * A per-axis positional motor measuring 2 asin(qi) while using the plain
   * joint axis as its Jacobian disagrees under compound rotations. The error is
   * therefore the geodesic rotation vector of target times inverse current, on
   * the short arc. Each axis drives an implicit velocity motor with damping d =
   * (c + k dt) strength-scaled plus passive damping and target speed (k e +
   * c_active w_target + f strength) / d_active+passive, the backward-Euler form
   * of PD with stiffness k = stiffness strength. With positive strength the
   * requested velocity is projected into the joint's limit box for the next
   * substep, read in its chart when it declares one, as the solver limits it.
   * The cap is the axis torque when any gain is active and zero otherwise.
   * Saturation is a demand forecast |d (speed - velocity)| > cap at the
   * command's velocity, before the substeps run.
   */
  export function preparePhysicalJointMotorCommand(
    prepared: Pick<
      IAutoMoviePhysicalJointMotorCommand.IInput,
      "joint" | "timestep"
    >,
  ): (
    input: Omit<
      IAutoMoviePhysicalJointMotorCommand.IInput,
      "joint" | "timestep"
    >,
  ) => IAutoMoviePhysicalJointMotorCommand.IOutput {
    return preparePhysicalJointMotorCommandInternal(prepared);
  }

  /**
   * Project a motor's requested relative angular velocity onto the linearized
   * native coordinate box for the next substep: each coordinate's rate held
   * between the rates that reach its axis's ends within the substep.
   *
   * The box is read in the coordinates the solver limits the joint in. A joint
   * declaring a sequential chart (`order`) is limited on its chart's angles
   * (`AutoMovieEnginePhysics.prepareProjectPhysicalJointRotation`, `AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits`), so its box
   * is read there, each free axis's rate the rate of its chart angle, as the
   * articulation drives it along the chart's axes (`solveXpbdArticulation`). A
   * compound rotation's independent twist coordinates differ from its chart
   * angles, and a box read in them sees ends the solver does not enforce: a
   * rotation inside its chart box read a fixed angle e past an end would ask e
   * / h of the motor every substep h, a speed growing as h shrinks that no
   * position correction removes, since the solver's velocities follow from its
   * corrected poses alone (Mueller, Macklin, Chentanez, Jeschke and Kim 2020,
   * "Detailed Rigid Body Simulation with Extended Position Based Dynamics",
   * section 3.3, v = dx / h). Otherwise, for theta = 2 atan2(qi, qw), the exact
   * differential includes the other quaternion components; projecting only the
   * named angular-velocity component fails at compound rotations, and eight
   * cyclic half-space passes bound work and preserve already admissible
   * requests. This constrains motor intent, not actual velocities or poses;
   * native constraints and the declared motor torque caps still govern motion.
   *
   * @param current The joint's relative rotation.
   * @param axes Its free axes and their ranges.
   * @param requested The requested relative angular velocity, per axis.
   * @param dt The substep, seconds.
   * @param order The joint's sequential chart, when it declares one.
   * @returns The projected velocity.
   */
  export function prepareProjectPhysicalJointVelocity(
    axes: readonly IAutoMoviePhysicalJointAxis[],
    dt: number,
    order?: readonly IAutoMoviePhysicalJointAxis["axis"][],
  ): (
    current: IAutoMovieQuaternion,
    requested: IAutoMovieVector3,
  ) => IAutoMovieVector3 {
    return prepareProjectPhysicalJointVelocityInternal(axes, dt, order);
  }

  /**
   * Prepare the solution of a bounded metre residual for one admitted
   * articulation with fixed pivots and projected joint ranges. The caller
   * supplies the pose and row callbacks in its own bone names.
   */
  export function prepareSolvePhysicalArticulationTargets(
    fixed: Pick<IAutoMovieSolvePhysicalArticulationTargets.IInput, "profile" | "bones">,
  ): (
    moment: Omit<
      IAutoMovieSolvePhysicalArticulationTargets.IInput,
      "profile" | "bones"
    >,
  ) => IAutoMovieResult<IAutoMovieSolvePhysicalArticulationTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMovieSolvePhysicalArticulationTargets.IResult | null> {
    return prepareSolvePhysicalArticulationTargetsInternal(fixed);
  }

  /**
   * Bounded damped least squares on the admitted profile's actual joint frames,
   * its damping adapted to the chain's smallest singular value (Nakamura and
   * Hanafusa 1986; Buss 2004). This changes motor targets, never solved bodies.
   * Each angular update stays inside its source-derived box limit and rotates
   * the complete child subtree. The returned residual explicitly retains an
   * unreachable endpoint goal. Unchanged branches are borrowed; every written
   * pose shell is detached first.
   */
  export function prepareSolvePhysicalChainTarget(
    fixed: Omit<IAutoMovieSolvePhysicalChainTarget.IInput, "targets" | "goal">,
  ): (
    moment: Pick<
      IAutoMovieSolvePhysicalChainTarget.IInput,
      "targets" | "goal"
    >,
  ) => IAutoMovieSolvePhysicalChainTarget.IResult {
    return prepareSolvePhysicalChainTargetInternal(fixed);
  }

  /**
   * Damped least-squares target update with an active set at box boundaries.
   * Re-solve on free columns when a bound coordinate requests outward travel;
   * clipping a complete unconstrained step can otherwise stall every
   * coordinate. SVD acts on the original design. Bounds constrain the search
   * direction and the nonlinear caller still owns backtracking and actual
   * residual admission.
   */
  export function solvePhysicalTargetStep(
    input: IAutoMovieSolvePhysicalTargetStep.IInput,
  ): IAutoMovieResult<number[], IAutoMoviePhysicalSimulationError, null> {
    return solvePhysicalTargetStepInternal(input);
  }

  /**
   * Both relationship populations share identities, residual rows and
   * articulated coordinate budgets before solver allocation.
   */
  export function admitPhysicalContactBindings(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    body: IAutoMoviePhysicalSimulationInput.IBody,
    bindings: IAutoMoviePhysicalContactBinding[] | undefined,
    pointBounds?: IAutoMoviePhysicalPointBound[],
  ): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
    return admitPhysicalContactBindingsInternal(
      input,
      body,
      bindings,
      pointBounds,
    );
  }

  /**
   * Admit shared support geometry before tracking or recovery can dereference a
   * carrier.
   */
  export function admitPhysicalSupportPattern(
    profile: IAutoMoviePhysicalProfile,
    pattern: IAutoMovieFootfallPattern,
    stepping: boolean,
  ): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
    return admitPhysicalSupportPatternInternal(profile, pattern, stepping);
  }

  /**
   * Record the rigid contacts the world's last step solved, one receipt sample
   * per touching collider pair, in the world's canonical pair order
   * (`AutoMovieEngineXpbdWorld.manifolds`: creation order of the first
   * collider, then of the second).
   *
   * A manifold's impulse is the sum of the normal impulses the step applied at
   * its patch points, newton seconds over the substep; its separation is the
   * least end-of-step separation of those points, metres; its point is the
   * first patch point's witness midpoint; its normal points from the first
   * collider toward the second. A manifold that received no positive impulse,
   * or whose points all ended separated, records nothing. Sensor overlaps are
   * not manifolds; the compliant law reads them. Pairs of one scene body's own
   * colliders and colliders the binding does not identify are skipped. A body
   * in exaggerated mode then receives the extra share `(gain - 1)` of the
   * impulse its side took, at the same point, so its response is the declared
   * multiple of the solved one; a share whose Float64 product overflows throws
   * instead of giving the body an infinite velocity.
   *
   * @param world The world with its bound colliders.
   * @param input The admitted simulation input; its bodies' modes and rate.
   * @param bound The world's binding: collider identities and segment bodies.
   * @param record The prepared recorder shared by the simulation's contacts.
   * @returns A reader of the last step's contacts at a cache second, updating
   *   the run, open and touched receipts.
   */
  export function prepareCollectPhysicalContacts(
    world: AutoMovieEngineXpbdWorld,
    input: IAutoMoviePhysicalSimulationInput.IInput,
    bound: IAutoMovieEnginePhysicalBinding,
    record = prepareRecordPhysicalContact(bound.colliders),
  ): (
    t: number,
    contacts: IAutoMovieContactReceipt[],
    active: IAutoMovieContactReceipt[],
    found: IAutoMovieContactReceipt[],
  ) => void {
    return prepareCollectPhysicalContactsInternal(world, input, bound, record);
  }

  /**
   * Compile contact-driven spray through the existing effect stream and
   * sampler. Colour, accumulation and physical coefficients belong to the
   * provider or production; Engine has no skin, coat, blood or species preset.
   * Each stream seed/digest covers actual contact bytes and its complete
   * recipe. Kinematic callers must explicitly supply their formula-derived
   * impulse estimate.
   */
  export function compileImpactEffects(
    input: IAutoMovieCompileImpactEffects.IInput,
  ): IAutoMovieCompiledEffect[] {
    return compileImpactEffectsInternal(input);
  }

  /**
   * Allocate a requested floating-base wrench at actual floor points.
   * Unilateral normal forces and the inscribed |fx|+|fz|<=mu*fy pyramid imply
   * Coulomb friction even for diagonal demand. Moments use each actual lever,
   * including yaw. Caron et al. 2015, Eqs.2–7, distinguish these conditions
   * from CoP alone. This bounded virtual-model allocation is not full inverse
   * dynamics: native constraints and motor caps still determine the actual
   * response. Returned wrench residuals expose infeasible demand rather than
   * inventing support.
   */
  export function distributePhysicalSupportWrench(
    input: IAutoMovieDistributePhysicalSupportWrench.IInput,
  ): IAutoMovieDistributePhysicalSupportWrench.IResult {
    return distributePhysicalSupportWrenchInternal(input);
  }

  /**
   * Bridge an {@link IAutoMovieImpact}'s impulse to a recoil
   * {@link IAutoMovieRecoilPush}: the missing consumer between collision
   * response and flinch. The impulse magnitude (N·s) scaled by
   * `gainDegPerImpulse` becomes the `flexion` the struck body yields;
   * {@link AutoMovieEnginePhysics.prepareImpactRecoil} then bounds that push by joint ROM and spreads it down
   * the chain. Kept deliberately simple (one dominant flexion axis): it is an
   * AI hint, not a solved contact response.
   */
  export function impulseToRecoilPush(
    impulse: IAutoMovieVector3,
    gainDegPerImpulse: number,
  ): IAutoMovieRecoilPush {
    return impulseToRecoilPushInternal(impulse, gainDegPerImpulse);
  }

  /**
   * Resolve only provider-declared overlapping pivot neighbours, never all self
   * contact.
   */
  export function prepareIsPhysicalPairExcluded(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    bound: IAutoMovieEnginePhysicalBinding,
  ): (first: number, second: number) => boolean {
    return prepareIsPhysicalPairExcludedInternal(input, bound);
  }

  /**
   * Shared self-contact exclusions for native filtering, goal fitting and
   * audit. Same owners, direct joint neighbours and declared overlapping pivot
   * regions cannot collide with themselves.
   */
  export function isPhysicalProfilePairExcluded(
    profile: IAutoMoviePhysicalProfile,
    a: string,
    b: string,
  ): boolean {
    return isPhysicalProfilePairExcludedInternal(profile, a, b);
  }

  /**
   * Prepare one body's relationship witnesses. Same-body endpoints follow the
   * candidate and outside receivers read the original actual snapshot.
   */
  export function physicalContactBindingRows(
    input: IAutoMoviePhysicalContactBindingRows.IInput,
  ): IAutoMovieResult<IAutoMoviePhysicalContactBindingRows.IResult, IAutoMoviePhysicalSimulationError, null> {
    return physicalContactBindingRowsInternal(input);
  }

  /**
   * Preserve original enabled endpoint promises and explicitly stationary
   * support patches. Recovery goals come from the declared trajectory, never an
   * unmet fitted pose; moving or reserved endpoints retain XYZ without a
   * planted-plane claim.
   */
  export function preparePhysicalContactSupportGoals(
    body: IAutoMoviePhysicalSimulationInput.IBody,
    floor: number,
    tolerance: number,
    rate: number,
  ): (
    target: IAutoMoviePhysicalSimulationInput.ITarget,
    t: number,
    step: number,
    state?: IAutoMoviePhysicalRecoveryState,
  ) => IAutoMoviePhysicalContactSupportRows.ISupport[] {
    return preparePhysicalContactSupportGoalsInternal(
      body,
      floor,
      tolerance,
      rate,
    );
  }

  /**
   * Keep an endpoint's existing XYZ promise and its explicitly declared real
   * support plane in the same solve. Geometry, witnesses and original goals are
   * borrowed only for this invocation.
   */
  export function preparePhysicalContactSupportRows(
    input: Omit<IAutoMoviePhysicalContactSupportRows.IInput, "supports">,
  ): (
    supports: IAutoMoviePhysicalContactSupportRows.IInput["supports"],
  ) => IAutoMovieLinearizePhysicalTargetRows.IRows[] {
    return preparePhysicalContactSupportRowsInternal(input);
  }

  /**
   * The limbs a recovery swing has lifted: under way and no longer seated,
   * which the stance and support tracking no longer carry.
   *
   * @param state The recovery's state, if any.
   * @returns Their endpoint bones, the swing's first.
   */
  export function physicalRecoveryLifted(
    state: IAutoMoviePhysicalRecoveryState | undefined,
  ): string[] {
    return physicalRecoveryLiftedInternal(state);
  }

  /**
   * The step under way for a limb, if any.
   *
   * @param state The recovery's state, if any.
   * @param bone The limb's endpoint bone.
   * @returns Its step, or undefined.
   */
  export function preparePhysicalRecoveryLimbSwing(
    bone: string,
  ): (
    state: IAutoMoviePhysicalRecoveryState | undefined,
  ) => IAutoMovieStepPlanner.IStep | undefined {
    return preparePhysicalRecoveryLimbSwingInternal(bone);
  }

  /**
   * The limbs asked to step that have not lifted: still support, each giving up
   * its share over its unloading ramp.
   *
   * @param state The recovery's state, if any.
   * @returns Their endpoint bones, the swing's first.
   */
  export function physicalRecoveryRequested(
    state: IAutoMoviePhysicalRecoveryState | undefined,
  ): string[] {
    return physicalRecoveryRequestedInternal(state);
  }

  /**
   * Where a limb's step under way is recorded: its latest unresolved record.
   *
   * @param steps The recovery's recorded steps, in time order.
   * @param bone The limb's endpoint bone.
   * @returns The record's index, or -1 when the limb has none.
   */
  export function physicalRecoveryStepRecord(
    steps: IAutoMoviePhysicalRecoveryState["steps"],
    bone: string,
  ): number {
    return physicalRecoveryStepRecordInternal(steps, bone);
  }

  /**
   * The steps a recovery has under way (`advancePhysicalBalance`), any limbs at
   * once. Each lifts as its step begins.
   *
   * @param state The recovery's state, if any.
   * @returns The swing, then the swings in the order they lifted; empty with
   *   none.
   */
  export function physicalRecoverySwing(
    state: IAutoMoviePhysicalRecoveryState | undefined,
  ): IAutoMovieStepPlanner.IStep[] {
    return physicalRecoverySwingInternal(state);
  }

  /**
   * Compute the unchanged reach-sphere root-lowering request without running
   * endpoint IK whose poses would be discarded. This is a bounded motor intent,
   * never a correction to an actual root.
   */
  export function preparePhysicalSupportRootDrop(
    fixed: Pick<
      IAutoMoviePhysicalSupportRootDrop.IInput,
      "profile" | "pattern"
    >,
  ): (
    input: Omit<
      IAutoMoviePhysicalSupportRootDrop.IInput,
      "profile" | "pattern"
    >,
  ) => number {
    return preparePhysicalSupportRootDropInternal(fixed);
  }

  /**
   * Fit one body's contact, support, floor and avoidance goals at its actual
   * root. An external receiver stays at the simultaneous actual placement.
   */
  export function preparePlanPhysicalContactTargets(
    fixed: IPlanPhysicalContactTargetsFixed,
  ): (
    input: Omit<
      IAutoMoviePlanPhysicalContactTargets.IInput,
      keyof IPlanPhysicalContactTargetsFixed
    >,
  ) => IAutoMovieResult<IAutoMoviePlanPhysicalContactTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalContactTargets.IResult | null> {
    return preparePlanPhysicalContactTargetsInternal(fixed);
  }

  /** What no moment of a body's contact targets changes. */
  export type IPlanPhysicalContactTargetsFixed = Pick<
    IAutoMoviePlanPhysicalContactTargets.IInput,
    "body" | "profiles" | "selfAvoidance" | "geometry" | "floor"
  >;

  /**
   * Fit declared support patches to a plane using their actual convex geometry.
   * Keep authored endpoint goals and their floor constraints in the same fit,
   * retaining any unresolved residual. A shared root-drop budget is consumed
   * across passes; cached bodies are never corrected. Non-planted patches
   * preserve their authored clearance, clamped to the floor, so a root-drop
   * correction cannot drive a swinging sole below it.
   */
  export function preparePlanPhysicalFloorSupportTargets(
    fixed: Omit<
      IAutoMoviePlanPhysicalFloorSupportTargets.IInput,
      "targets" | "goals" | "planted" | "endpointHeights"
    >,
  ): (
    input: Pick<
      IAutoMoviePlanPhysicalFloorSupportTargets.IInput,
      "targets" | "goals" | "planted" | "endpointHeights"
    >,
  ) => IAutoMovieResult<IAutoMoviePlanPhysicalFloorSupportTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalFloorSupportTargets.IResult | null> {
    return preparePlanPhysicalFloorSupportTargetsInternal(fixed);
  }

  /**
   * Correct support joint goals for the root's actual placement, so root
   * tracking error does not become foot sliding.
   */
  export function preparePlanPhysicalRootSupportTargets(
    body: IAutoMoviePlanPhysicalRootSupportTargets.IInput["body"],
    root: string,
  ): (
    input: Pick<
      IAutoMoviePlanPhysicalRootSupportTargets.IInput,
      "targets" | "excluded"
    >,
    pose: IAutoMovieRigidTransform,
  ) => Record<string, IAutoMovieRigidTransform> {
    return preparePlanPhysicalRootSupportTargetsInternal(body, root);
  }

  /**
   * Feed a changed support placement back to bounded joint goals. Root lowering
   * follows the actual chain reach sphere and an explicit posture budget; it
   * never teleports a body or moves the requested support to hide a residual.
   */
  export function preparePlanPhysicalSupportTargets(
    fixed: Pick<
      IAutoMoviePlanPhysicalSupportTargets.IInput,
      "profile" | "pattern" | "iterations" | "tolerance"
    >,
  ): (
    input: Pick<
      IAutoMoviePlanPhysicalSupportTargets.IInput,
      "targets" | "goals" | "maximumRootDrop"
    >,
  ) => IAutoMoviePlanPhysicalSupportTargets.IResult {
    return preparePlanPhysicalSupportTargetsInternal(fixed);
  }

  /**
   * Build the world's collider-pair filter for one bound run: two colliders of
   * the same segment, of a joint's two segments, or of a pair the profile
   * declares in `collisionExclusions` never touch; colliders of different scene
   * bodies, and a body's undeclared non-adjacent segments, always may. The
   * world consults the filter for contact response and for sensor overlaps
   * alike, so the compliant layer sees the same pairs as the rigid solve. Every
   * collider of a segment shares its record, including a compliant surface's
   * rigid core. A collider the binding does not identify is resolved by
   * `AutoMovieEnginePhysics.prepareIsPhysicalPairExcluded` on the live input, which the floor and unknown
   * colliders pass.
   *
   * @param input The admitted simulation input: profiles, joints and
   *   exclusions.
   * @param bound The world's binding: collider identities by handle.
   * @returns The filter `AutoMovieEngineXpbdWorld.step` takes; true admits the
   *   pair.
   */
  export function preparePhysicalContactHooks(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    bound: IAutoMovieEnginePhysicalBinding,
  ): AutoMovieEngineXpbdWorld.Filter {
    return preparePhysicalContactHooksInternal(input, bound);
  }

  /**
   * Bounded cyclic projection of a common root translation onto support-reach
   * balls. Each limb origin translates equally; support goals remain fixed.
   * This produces a kinematic seed, never teleports a simulated body. Convex
   * projection can exhaust its finite budget or meet incompatible balls; the
   * original residual remains observable and no goal is moved to hide it.
   */
  export function projectPhysicalSupportReach(
    input: IAutoMovieProjectPhysicalSupportReach.IInput,
  ): IAutoMovieProjectPhysicalSupportReach.IResult {
    return projectPhysicalSupportReachInternal(input);
  }

  /**
   * A step's touching pairs that responded, one manifold each: non-sensor pairs
   * with their normal from the first collider toward the second and every patch
   * point's world witness midpoint, its separation where the step found it and
   * the normal impulse the step transferred there: the position passes'
   * multiplier over the substep, `lambda / h`, plus the velocity passes'
   * impulse, which together are the momentum the contact gave each body.
   *
   * @param contacts The step's contacts, the points of one pair adjacent.
   * @param h The substep, seconds.
   * @returns Fresh manifolds, in pair order; their colliders are the contacts'.
   */
  export function readXpbdManifolds(
    contacts: readonly AutoMovieEngineXpbdWorld.IContact[],
    h: number,
  ): AutoMovieEngineXpbdWorld.IManifold[] {
    return readXpbdManifoldsInternal(contacts, h);
  }

  /** Merge core and compliant-surface impulses into one shape-pair episode. */
  export function recordPhysicalContact(
    input: IAutoMovieRecordPhysicalContact.IInput,
  ): IAutoMovieContactReceipt {
    return recordPhysicalContactInternal(input);
  }

  /** Prepare one solver's bound collider identities for contact contributions. */
  export function prepareRecordPhysicalContact(
    colliders: readonly (IAutoMovieContactReceipt["a"] | undefined)[],
  ): (
    a: number,
    b: number,
    input: Omit<IAutoMovieRecordPhysicalContact.IInput, "a" | "b">,
  ) => IAutoMovieContactReceipt {
    return prepareRecordPhysicalContactInternal(colliders);
  }

  /**
   * Resolve a collision between bodies `a` and `b` across unit contact `normal`
   * (pointing from `a` to `b`) into an abstracted {@link IAutoMovieImpact}.
   *
   * Impulse is the textbook normal response, `jn = (1+e)·closing / (1/mₐ +
   * 1/m_b)`, but the **effective restitution and a qualitative kind** come from
   * a cheap, deterministic material heuristic rather than a contact solver: a
   * fast strike into a soft, penetrable body **embeds** (no rebound) or, if
   * very fast and very soft, passes **through** (only a fraction of the
   * momentum transfers); a hard, bouncy pair **bounces**; otherwise it
   * **deflects**. Bodies already separating yield a pure `deflect` with no
   * impulse.
   */
  export function resolveImpact(
    a: IAutoMovieImpactBodyState,
    b: IAutoMovieImpactBodyState,
    normal: IAutoMovieVector3,
  ): IAutoMovieImpact {
    return resolveImpactInternal(a, b, normal);
  }

  /**
   * The recorded steps with a limb's step under way resolved: its latest
   * unresolved record marked with when and how it ended, for replay, audio and
   * support audits.
   *
   * @param steps The recovery's recorded steps, in time order.
   * @param bone The limb's endpoint bone.
   * @param resolved When the step was resolved, local seconds, and how.
   * @returns A new list, or the input itself when the limb has no record.
   */
  export function resolvePhysicalRecoveryStep(
    steps: IAutoMoviePhysicalRecoveryState["steps"],
    bone: string,
    resolved: NonNullable<
      IAutoMoviePhysicalRecoveryState["steps"][number]["resolved"]
    >,
  ): IAutoMoviePhysicalRecoveryState["steps"] {
    return resolvePhysicalRecoveryStepInternal(steps, bone, resolved);
  }

  /**
   * Return a warm support seed's redundant coordinates to the authored posture.
   *
   * A warm seed keeps the previous fit's task-space choice, such as which way a
   * near-straight chain bends. The support task constrains only each endpoint
   * and its planted floor witnesses, so a coordinate change in that task's null
   * space (a limb swivel or patch yaw) has no restoring term in the
   * least-squares fit, whose steps never leave the row space. Carried forward
   * from step to step, such a change accumulates under root sway. This applies
   * Liégeois's redundancy resolution once to the seed: the coordinate
   * difference to the admitted authored posture is split along the right
   * singular directions of the support-task Jacobian. Directions are returned
   * to authored from the smallest linearized task effect upward while the
   * root-sum-square of those effects stays within the fit's own residual
   * tolerance; the remaining directions keep the warm task-space choice. The
   * null space therefore always returns, and a near-singular row (whose
   * singular value is small but whose task effect is second order) does not
   * hold a first-order posture offset. The subsequent bounded fit corrects the
   * task within the same tolerance.
   *
   * Coordinates are the native independent twist coordinates θ = 2 atan(q_axis
   * / w) owned by {@link AutoMovieEnginePhysics.prepareProjectPhysicalJointRotation}. The Jacobian uses
   * central differences with the error-optimal step ε^(1/3); its truncation and
   * rounding noise is of relative order ε^(2/3), far below the tolerance
   * budget, so numerically null directions always return. ROM projection
   * follows the update.
   */
  export function prepareResolvePhysicalSupportRedundancy(
    fixed: Omit<
      IAutoMovieResolvePhysicalSupportRedundancy.IInput,
      "seed" | "authored"
    >,
  ): (
    input: Pick<
      IAutoMovieResolvePhysicalSupportRedundancy.IInput,
      "seed" | "authored"
    >,
  ) => Record<string, IAutoMovieRigidTransform> {
    return prepareResolvePhysicalSupportRedundancyInternal(fixed);
  }

  /**
   * A step timed from a moment again: its start moved there and its end with
   * it, keeping its duration. A request not yet lifted keeps being timed from
   * now until it lifts, and is timed from its lift-off then.
   *
   * @param step The step.
   * @param seconds The new start, local seconds.
   * @returns A new step; the input is unchanged.
   */
  export function prepareRetimePhysicalRecoveryStep(
    step: IAutoMovieStepPlanner.IStep,
  ): (t: number) => IAutoMovieStepPlanner.IStep {
    return prepareRetimePhysicalRecoveryStepInternal(step);
  }

  /**
   * Local accumulating appearance weight at an actual provider surface point.
   * Provider-owned colour/roughness channels consume this scalar. Each contact
   * centre is supplied in the same current provider frame as the sample, so
   * skin marks follow the struck region through later articulation. Engine does
   * not choose a whole-part tint or assert a medical bruise model.
   */
  export function prepareSampleContactSurfaceResponse(
    fixed: Omit<
      IAutoMovieSampleContactSurfaceResponse.IInput,
      "time" | "point" | "center"
    >,
  ): (
    input: Pick<
      IAutoMovieSampleContactSurfaceResponse.IInput,
      "time" | "point" | "center"
    >,
  ) => number {
    return prepareSampleContactSurfaceResponseInternal(fixed);
  }

  /**
   * Admit a contact receipt and return completed measurements no later than the
   * nonnegative film second. The default Infinity reads the whole valid
   * episode. Geometric events carry no solved impulse or completed solver
   * samples. A malformed receipt or cutoff throws before the caller receives
   * any events.
   */
  export function prepareSamplePhysicalContactEvents(
    receipt: IAutoMovieContactReceipt,
  ): (t?: number) => IAutoMovieContactReceipt[] {
    return prepareSamplePhysicalContactEventsInternal(receipt);
  }

  /**
   * Sample the declared recovery trajectory and its derivative at one clock,
   * independently of native control or cache-frame ownership.
   */
  export function prepareSamplePhysicalRecoveryGoal(
    fixed: Pick<
      IAutoMovieSamplePhysicalRecoveryGoal.IInput,
      "swing" | "height"
    >,
  ): (
    input: Pick<
      IAutoMovieSamplePhysicalRecoveryGoal.IInput,
      "point" | "velocity" | "time"
    >,
  ) => IAutoMovieSamplePhysicalRecoveryGoal.IResult {
    return prepareSamplePhysicalRecoveryGoalInternal(fixed);
  }

  /**
   * Replay a support's actual controller ownership and accepted goal adjustment
   * at one second. Completed future landings cannot alter an earlier sample;
   * authored handoffs end endpoint ownership while retaining the independently
   * adopted body displacement.
   */
  export function prepareSamplePhysicalRecoverySupport(
    bone: string,
  ): (
    state: IAutoMoviePhysicalRecoveryState | undefined,
    t: number,
  ) => IAutoMovieSamplePhysicalRecoverySupport.IResult {
    return prepareSamplePhysicalRecoverySupportInternal(bone);
  }

  /**
   * Apply implicit Kelvin-Voigt surface impulses to the sensor overlaps of the
   * world's last step. A compliant surface is a sensor collider; its rigid
   * core, a separate collider at the declared compression limit, takes part in
   * the rigid solve instead.
   *
   * Each overlapping pair with a compliant first surface (`surfaces`, the lower
   * collider order first) is measured once at the current poses by convex
   * signed distance (`physicalShapePairContact`); a pair that has separated, or
   * whose surfaces belong to one scene body, gets nothing. The normal impulse
   * `j` solves the implicit law over the substep `dt`, with the two compliances
   * `c_a`, `c_b` in series, the compliance-weighted damping `c_d` and the
   * effective inverse mass `w` of both bodies at the witness midpoint along the
   * normal: `j = (dt d + dt (dt + c_d) v_n) / (c_a + c_b + dt (dt + c_d) w)`,
   * evaluated in compliance-normalized form and clamped at zero, where `d` is
   * the depth and `v_n` the approach speed. Coulomb friction opposes the
   * tangential slip, bounded by the mean friction times `j` and by the impulse
   * that stops the slip. Each dynamic body receives the combined impulse times
   * its surface's response gain, the first body along the normal's reverse; a
   * kinematic body receives none. The next step integrates the response.
   *
   * @param world The world, after a step; its sensor overlaps and bodies.
   * @param surfaces Each bound collider's compliance (m/N), damping (s),
   *   friction and gain, by handle.
   * @param seconds Seconds that stamp the measurements.
   * @param dt The substep, seconds.
   * @returns One measurement per responding pair: the handles, point, normal
   *   from the first toward the second, impulse (N s), the normal impulse each
   *   side received, and the separation (m).
   */
  /** Solve a positive-definite dense quadratic program by active set. */
  export function solveDenseActiveSet(
    problem: AutoMovieEnginePhysics.ISolveDenseActiveSetProblem,
  ): number[] | null {
    return solveDenseActiveSetInternal(problem);
  }

  /** Solve a diagonal XPBD quadratic program with its warm active set. */
  export function solveXpbdDualActiveSet(
    problem: AutoMovieEnginePhysics.ISolveXpbdDualActiveSetProblem,
  ): AutoMovieEnginePhysics.ISolveXpbdDualActiveSetResult | null {
    return solveXpbdDualActiveSetInternal(problem);
  }

  /** Freeze a contact patch and return its signed-separation linearization. */
  export function prepareLinearizePhysicalSeparation(
    geometry: IAutoMoviePreparePhysicalGeometry.IQueries,
    a: Omit<IAutoMoviePreparePhysicalGeometry.ICollider, "pose">,
    b: Omit<IAutoMoviePreparePhysicalGeometry.ICollider, "pose">,
  ): (
    poseA: IAutoMovieRigidTransform,
    poseB: IAutoMovieRigidTransform,
    measured?: ReturnType<IAutoMoviePreparePhysicalGeometry.IQueries["contact"]>,
  ) => (
    first: IAutoMovieRigidTransform,
    second: IAutoMovieRigidTransform,
  ) => number {
    return prepareLinearizePhysicalSeparationInternal(geometry, a, b);
  }

  /**
   * Apply implicit Kelvin-Voigt surface impulses to the sensor overlaps of the
   * world's last step. A compliant surface is a sensor collider; its rigid
   * core, a separate collider at the declared compression limit, takes part in
   * the rigid solve instead.
   *
   * Visit overlaps in recorded order and measure each pair once by convex
   * signed distance. The first compliant collider in the pair initiates the
   * response. Separated pairs and pairs on one scene body receive no impulse.
   * The normal impulse solves the implicit law over
   * `dt`, using the two compliances in series, compliance-weighted damping and
   * effective inverse mass at the witness midpoint. Coulomb friction opposes
   * tangential slip, bounded by the mean friction times the normal impulse and
   * by the impulse that stops the slip. Dynamic bodies receive the combined
   * impulse times their surface's response gain; kinematic bodies receive none.
   * The next step integrates the response.
   *
   * @param world The world with its bound colliders.
   * @param surfaces Each bound collider's compliance (m/N), damping (s),
   *   friction and gain, by handle.
   * @param dt The substep, in seconds.
   * @returns A reader at a second. It gives one measurement per responding
   *   pair: the handles, point, normal
   *   from the first toward the second, impulse (N s), the normal impulse each
   *   side received, and the separation (m).
   */
  export function prepareSolvePhysicalCompliantContacts(
    world: AutoMovieEngineXpbdWorld,
    surfaces: readonly (
      | IAutoMovieSolvePhysicalCompliantContacts.ISurface
      | undefined
    )[],
    dt: number,
  ): (t: number) => IAutoMovieSolvePhysicalCompliantContacts.IMeasurement[] {
    return prepareSolvePhysicalCompliantContactsInternal(world, surfaces, dt);
  }

  /**
   * Suggest how a collision resolves: run {@link resolveImpact} for the impulse,
   * bridge it to a recoil push, and (when a struck `chain` + `skeleton` are
   * given) bound that push by joint ROM into a flinch pose via
   * {@link AutoMovieEnginePhysics.prepareImpactRecoil}. This is the reusable core the pipeline (and
   * {@link detectBodyCollision}) attaches to a contact warning; it wires
   * together resolveImpact and impactRecoil, whose consumer was previously
   * missing.
   */
  export function suggestCollisionResponse(
    props: IAutoMovieSuggestCollisionResponse.IProps,
  ): IAutoMovieCollisionResponse {
    return suggestCollisionResponseInternal(props);
  }

  /**
   * Carry the previous local support correction through an authored change
   * instead of selecting a fresh straight-chain bend branch, then return its
   * support-task null space to the authored posture so unconstrained swivel or
   * patch yaw cannot accumulate across steps. The original world endpoints,
   * root intent and ROM remain the fitting constraints.
   */
  export function prepareWarmPhysicalSupportTargets(
    fixed: Omit<
      IAutoMovieWarmPhysicalSupportTargets.IInput,
      "targets" | "before" | "previous"
    >,
  ): (
    input: Pick<
      IAutoMovieWarmPhysicalSupportTargets.IInput,
      "targets" | "before" | "previous"
    >,
  ) => Record<string, IAutoMovieRigidTransform> {
    return prepareWarmPhysicalSupportTargetsInternal(fixed);
  }

  /**
   * Admit candidate-relative point intervals without inventing anatomy, axes or
   * a goal point.
   */
  export function admitPhysicalPointBounds(
    profiles: Readonly<Record<string, IAutoMoviePhysicalProfile>>,
    body: string,
    bounds: readonly IAutoMoviePhysicalPointBound[],
    ids: string[],
  ): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
    return admitPhysicalPointBoundsInternal(profiles, body, bounds, ids);
  }

  /**
   * Build the **flinch** a struck body yields under an impact: the reactive
   * `push` (a deflection driven by the impulse) propagates down a `chain` of
   * bones (from the contact bone toward the body) losing strength by `falloff`
   * each link, and **each joint only yields as far as its ROM allows**
   * ({@link IAutoMovieJointConstraint}). So what the hit _does_ to the body is
   * bounded by the same joint ranges the engine already validates against: a
   * neck can only snap so far, a spine only bend so much.
   *
   * This is the ROM-aware half of collision response: the reactive force
   * decides how hard the push is, the joint ROM decides how far the body
   * actually goes. The caller maps an {@link IAutoMovieImpact}'s impulse to the
   * `push` magnitude.
   */
  export function prepareImpactRecoil(
    chain: AutoMovieHumanoidBone[],
    skeleton: IAutoMovieSkeleton,
    falloff: number = 0.6,
  ): (push: IAutoMovieRecoilPush) => IAutoMoviePose {
    return prepareImpactRecoilInternal(chain, skeleton, falloff);
  }

  /** Whether a placed shape's horizontal bounds stay inside the declared floor. */
  export function prepareInPhysicalFloorBounds(
    shape: IAutoMoviePhysicalShape,
    floor: IAutoMoviePhysicalSimulationInput.IInput["floorBounds"],
  ): (pose: IAutoMovieRigidTransform) => boolean {
    return prepareInPhysicalFloorBoundsInternal(shape, floor);
  }

  /**
   * Evaluate one scalar relationship with coherent same-body motion and an
   * actual external reference. The shape direction is converted from world to
   * bone-local coordinates.
   */
  export function preparePhysicalPointProjection(
    body: string,
    profiles: Readonly<Record<string, IAutoMoviePhysicalProfile>>,
    bound: IAutoMoviePhysicalPointBound,
  ): (
    actual: Readonly<
      Record<string, Readonly<Record<string, IAutoMovieRigidTransform>>>
    >,
    poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ) => number {
    return prepareAuthoredPhysicalPointProjection(body, profiles, bound);
  }

  /**
   * The authored pose's centre of mass and its velocity, world: each segment's
   * centre of mass carried by its sampled authored pose, p + R c, and moving
   * with its sampled linear and angular velocity, v + w x (R c), weighted by
   * the segment's share of the body's mass.
   *
   * @param profile The body's provider profile.
   * @param goals The authored targets sampled this substep, by bone.
   * @returns The centre, metres, and its velocity, metres per second.
   */
  export function preparePhysicalAuthoredCenter(
    profile: IAutoMoviePhysicalProfile,
  ): (
    goals: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>,
  ) => IPhysicalAuthoredCenterResult {
    return preparePhysicalAuthoredCenterInternal(profile);
  }

  /** The authored pose's world centre of mass and its velocity. */
  export interface IAuthoredCenter {
    /** Mass-weighted world centre of mass, metres. */
    center: IAutoMovieVector3;
    /** Mass-weighted world velocity, metres per second. */
    velocity: IAutoMovieVector3;
  }

  /**
   * Switch native ownership at declared subtree boundaries. Activation retains
   * the actual transform and explicitly carries the native kinematic COM and
   * angular velocities. Return uses cubic Hermite corrections in parent-local
   * transforms; SO(3)'s left Jacobian preserves the initial angular derivative.
   * A return starts from the measured native pose and twist. The return-path
   * checks admit the remaining joint error against the handoff envelope.
   * Colliders and cache readers follow these same native placements.
   *
   * @param input The admitted body, native binding, target goals, tick and
   *   rate.
   * @returns The bones whose native ownership changed.
   */
  export function prepareAdvancePhysicalOwnership(
    fixed: Pick<
      IAdvancePhysicalOwnershipInput,
      "body" | "bound" | "nativeRate"
    >,
  ): (
    input: Omit<
      IAdvancePhysicalOwnershipInput,
      "body" | "bound" | "nativeRate"
    >,
  ) => IAdvancePhysicalOwnershipResult {
    return prepareAdvancePhysicalOwnershipInternal(fixed);
  }

  /** The ownership after a pass, with what the caller keeps in the binding. */
  export interface IAdvancePhysicalOwnershipResult {
    /** The dynamic segments' bones, the binding's `dynamic`. */
    selected: string[];

    /** The goals as the pass wrote them. */
    goals: Record<string, IAutoMovieSamplePhysicalTarget.IResult>;

    /** Each segment's transition, the binding's `handoffs`. */
    transitions: (IAutoMoviePhysicalHandoff | undefined)[];

    /** The events the caller adds to the binding's `ownership`. */
    ownership: IAutoMovieEnginePhysicalBinding["ownership"];
  }

  /**
   * Map a Cartesian actuator demand through virtual work, tau=J^T wrench (Pratt
   * et al., ICRA 1997). A point-force column is axis cross lever; reverse
   * traversal controls a proximal body relative to the support. Accumulate in
   * each actual parent joint frame. Existing implicit joint motors apply these
   * demands within their torque caps.
   *
   * @param input The admitted chain, force, moment and existing torque demands.
   */
  export function prepareAccumulatePhysicalMotorTorques(
    fixed: Pick<
      IAccumulatePhysicalMotorTorquesInput,
      "profile" | "chain" | "carrier"
    >,
  ): (
    input: Omit<
      IAccumulatePhysicalMotorTorquesInput,
      "profile" | "chain" | "carrier"
    >,
  ) => (IAutoMovieVector3 | undefined)[] {
    return prepareAccumulatePhysicalMotorTorquesInternal(fixed);
  }

  /**
   * Apply one joint's bounded quaternion PD command to its implicit velocity
   * motors, each with its axis's declared torque bound in both directions.
   *
   * @param input The world, joint, measured and target state, and gains.
   * @returns The configured motor's angular result.
   */
  export function prepareConfigurePhysicalJointMotor(
    fixed: Pick<IConfigurePhysicalJointMotorInput, "world" | "joint">,
  ): (
    input: Omit<IConfigurePhysicalJointMotorInput, "world" | "joint">,
  ) => IConfigurePhysicalJointMotorResult {
    return prepareConfigurePhysicalJointMotorInternal(fixed);
  }

  /** The command's report and the motors its caller sets on the native joint. */
  export interface IConfigurePhysicalJointMotorResult
    extends IAutoMovieConfigurePhysicalJointMotor.IResult {
    /** Each declared axis's motor, in the joint's axis order. */
    motors: AutoMovieEngineXpbdJoint["motors"][number][];
  }

  /**
   * Fit the body's coherent balance posture for the current native interval.
   *
   * @param input The admitted body, support state, goals and interval context.
   * @returns The balance posture targets and interval result.
   */
  export function prepareTrackPhysicalBalanceTargets(
    fixed: Pick<
      AutoMovieEnginePhysicsTrackingTypes.IBalanceTargetsInput,
      "body" | "bound" | "settings" | "root"
    >,
  ): (
    input: Omit<
      AutoMovieEnginePhysicsTrackingTypes.IBalanceTargetsInput,
      "body" | "bound" | "settings" | "root" | "goals"
    >,
  ) => IAutoMovieResult<ITrackPhysicalBalanceTargetsResult, IAutoMoviePhysicalSimulationError, null> {
    return prepareTrackPhysicalBalanceTargetsInternal(fixed);
  }

  /** The balance's plan, its goals and the root's drop at one moment. */
  export interface ITrackPhysicalBalanceTargetsResult
    extends IAutoMovieTrackPhysicalBalanceTargets.IResult {
    /** The plan in force, which the caller keeps in the binding. */
    planned: AutoMovieEnginePhysicalTargetInterval.IPrepared<IAutoMovieEnginePhysicalBinding.IPlannedRecovery>;

    /** The goals the caller lays over the authored ones. */
    goals: ReturnType<
      ReturnType<typeof AutoMovieEnginePhysicalTargetInterval.prepareSample>
    >;
  }

  /**
   * Resolve contact relationships into motor targets for the current interval.
   * Only motor goals change; a target in an admitted coupled group takes its
   * plan from one group fit, which `peers` lets read the other members.
   *
   * @param input The admitted simulation.
   * @param body The body.
   * @param target The body's current declared target.
   * @param bound The native wrappers and cached interval plans.
   * @param step The enclosing interval.
   * @param goals The sampled motor references by bone, updated in place.
   * @param seconds The native tick time, seconds.
   * @param revision The recovery-state revision; 0 when absent.
   * @param scene The interval's cached scene, if read already.
   * @param state The body's recovery state, if it balances.
   * @param peers The contact group's other members, if coupled.
   * @returns The updated scene when one is available.
   */
  export function prepareTrackPhysicalContactTargets(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    prepared: IPhysicalContactTrackingBody,
    bound: IAutoMovieEnginePhysicalBinding,
    readScene: ReturnType<typeof prepareReadPhysicalScene>,
    trackCoupled: ReturnType<typeof prepareTrackPhysicalCoupledTargets> | undefined,
  ): (
    target: IAutoMoviePhysicalSimulationInput.ITarget,
    step: number,
    t: number,
    revision?: number,
    scene?: Record<string, Record<string, IAutoMovieRigidTransform>>,
    state?: IAutoMoviePhysicalRecoveryState,
    peers?: AutoMovieEnginePhysicsTrackingTypes.IContactTargetsPeers,
  ) => IAutoMovieResult<ITrackPhysicalContactTargetsResult, IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError> {
    return prepareTrackPhysicalContactTargetsInternal(
      input,
      prepared,
      bound,
      readScene,
      trackCoupled,
    );
  }

  /** The scene read, with the plan and goals when the body has contacts. */
  export interface ITrackPhysicalContactTargetsResult {
    /** The scene, read when the plan needed it. */
    scene: AutoMovieEnginePhysicsTrackingTypes.IContactTargetsResult;

    /** The plan in force, which the caller keeps in the binding. */
    planned?: AutoMovieEnginePhysicalTargetInterval.IPrepared<IAutoMoviePhysicalTargetInterval.IPlan>;

    /** The goals the caller lays over the authored ones. */
    goals?: ReturnType<
      ReturnType<typeof AutoMovieEnginePhysicalTargetInterval.prepareSample>
    >;
  }

  /**
   * Fit root support endpoint targets that remain disjoint from balance
   * posture.
   *
   * @param input The admitted body, root pose, excluded joints and interval.
   */
  export function prepareTrackPhysicalRootSupportTargets(
    fixed: Pick<
      AutoMovieEnginePhysicsTrackingTypes.IRootSupportTargetsInput,
      "body" | "bound" | "rate" | "nativeRate"
    >,
    root: string,
  ): (
    input: Omit<
      AutoMovieEnginePhysicsTrackingTypes.IRootSupportTargetsInput,
      "body" | "bound" | "rate" | "nativeRate" | "goals"
    >,
  ) => ITrackPhysicalRootSupportTargetsResult | undefined {
    return prepareTrackPhysicalRootSupportTargetsInternal(fixed, root);
  }

  /** The root-supported limbs' plan and goals at one moment. */
  export interface ITrackPhysicalRootSupportTargetsResult {
    /** The plan in force, which the caller keeps in the binding. */
    planned: AutoMovieEnginePhysicalTargetInterval.IPrepared<IAutoMoviePhysicalTargetInterval.IPlan>;

    /** The goals the caller lays over the authored ones. */
    goals: ReturnType<
      ReturnType<typeof AutoMovieEnginePhysicalTargetInterval.prepareSample>
    >;
  }

  /**
   * Compute the bounded external root force and torque for one integration
   * step.
   *
   * @param input The body's root state, authored goal, gravity and duration.
   * @returns The bounded world force and torque.
   */
  export function preparePhysicalRootExternal(
    fixed: Pick<
      AutoMovieEnginePhysicsTrackingTypes.IRootExternalInput,
      "body" | "settings" | "dt"
    >,
  ): (
    input: Omit<
      AutoMovieEnginePhysicsTrackingTypes.IRootExternalInput,
      "body" | "settings" | "dt"
    >,
  ) => AutoMovieEnginePhysicsTrackingTypes.IRootExternalResult {
    return preparePhysicalRootExternalInternal(fixed);
  }

  /**
   * Resolve the support bounds, released contacts and stance carriers for a
   * root task.
   *
   * @param input The support pattern, selected limbs, bodies, seating and load.
   * @returns The populated root-task transition fields.
   */
  export function preparePhysicalRootTransitions(
    fixed: Pick<
      AutoMovieEnginePhysicsTrackingTypes.IRootTransitionsInput,
      "pattern" | "profile" | "segments"
    >,
  ): (
    input: Omit<
      AutoMovieEnginePhysicsTrackingTypes.IRootTransitionsInput,
      "pattern" | "profile" | "segments"
    >,
  ) => AutoMovieEnginePhysicsTrackingTypes.IRootTransitionsResult {
    return preparePhysicalRootTransitionsInternal(fixed);
  }

  /** The result of `physicalShapeGjkWitness`. */
  export interface IPhysicalShapeGjkWitnessResult {
    /** Estimated nonnegative distance, metres. */
    distance: number;
    /** The witness point on the second solid. */
    point: IAutoMovieVector3;
  }

  /** The `input` argument of `AutoMovieEnginePhysics.prepareAdvancePhysicalOwnership`. */
  export interface IAdvancePhysicalOwnershipInput {
    /** Admitted provider and ownership duration. */
    body: IAutoMoviePhysicalSimulationInput.IBody;
    /** Current causal ownership selection. */
    target: IAutoMoviePhysicalSimulationInput.ITarget;
    /** Native handles and serialized transition state. */
    bound: IAutoMovieEnginePhysicalBinding;
    /** Authored or contact-fitted world goals. */
    goals: Record<
      string,
      IAutoMovieSamplePhysicalTarget.IResult
    >;
    /** Exact next solver tick. */
    tick: number;
    /** Declared integer native ticks per second. */
    nativeRate: number;
  }

  /** The `input` argument of `AutoMovieEnginePhysics.prepareAccumulatePhysicalMotorTorques`. */
  export interface IAccumulatePhysicalMotorTorquesInput {
    /**
     * Admitted articulated geometry.
     */
    profile: IAutoMoviePhysicalProfile;
    /**
     * Current actual native segments.
     */
    segments: readonly AutoMovieEngineXpbdBody[];
    /**
     * Actuator path from proximal to distal.
     */
    chain: readonly string[];
    /**
     * Actual segment carrying the application point, independent of the support
     * endpoint owner.
     */
    carrier: string;
    /**
     * World point controlled by the force.
     */
    point: IAutoMovieVector3;
    /**
     * Bounded Cartesian demand, newtons.
     */
    force: IAutoMovieVector3;
    /**
     * Bounded world moment at that point, N m.
     */
    torque: IAutoMovieVector3;
    /**
     * Control the proximal root relative to a distal support when true.
     */
    reverse: boolean;
    /**
     * Existing joint-frame feed-forward demands to accumulate, in the profile's
     * joint order.
     */
    torques: (IAutoMovieVector3 | undefined)[];
  }

  /** The `input` argument of `AutoMovieEnginePhysics.prepareConfigurePhysicalJointMotor`. */
  export interface IConfigurePhysicalJointMotorInput {
    /** The world whose native substep the command integrates over. */
    world: AutoMovieEngineXpbdWorld;
    /** Joint whose declared axes, gains and caps are commanded. */
    joint: IAutoMoviePhysicalJoint;
    /** Current child-relative joint rotation. */
    current: IAutoMovieQuaternion;
    /** Target child-relative joint rotation. */
    target: IAutoMovieQuaternion;
    /** Current relative angular velocity in the joint frame, rad/s. */
    velocity: IAutoMovieVector3;
    /** Target relative angular velocity in the joint frame, rad/s. */
    targetVelocity: IAutoMovieVector3;
    /**
     * Tracking fraction in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    strength: number;
    /**
     * Optional joint-frame torque feed-forward, N m, scaled by strength. When
     * given, each motor's target speed is the posture's alone, without it.
     */
    feedForward?: IAutoMovieVector3;
    /**
     * Fraction of the declared stiffness kept, in [0, 1]; absent keeps all of
     * it.
     *
     * @minimum 0
     * @maximum 1
     */
    stiffnessScale?: number;
    /**
     * Fraction of the declared active damping kept, in (0, 1]; absent keeps all
     * of it.
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    dampingScale?: number;
  }
}
