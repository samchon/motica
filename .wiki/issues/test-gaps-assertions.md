# Unit assertions to inspect

Use the [test inventory](test-gaps.md) for the scan rules and priorities. Locations refer to `eb42b712d1`. These are review candidates. Check the fixture and its helpers before editing.

## P1. Distinguish the expected refusal

The 215 sites below accept a broad exception. A bare call omits a matcher (171), Error accepts the base class (21) and message supplies assertion text only (23). Check the owning contract. Preserve legitimate exceptions and match their stable type or code when it matters. For a result contract, assert the discriminator, diagnostic location and allowed partial value. For file operations, verify the prior file and absence of unintended output independently.

| Unit file | Line and matcher |
| --- | --- |
| [packages/archetypes/src/internal/articulated-placement/makeFacingContactFrameRigidContactFrames.test.ts](../../packages/archetypes/src/internal/articulated-placement/makeFacingContactFrameRigidContactFrames.test.ts) | 62 bare |
| [packages/archetypes/src/internal/handheld-accessories/createUmbrellaArchetype.test.ts](../../packages/archetypes/src/internal/handheld-accessories/createUmbrellaArchetype.test.ts) | 35 bare, 38 bare |
| [packages/archetypes/src/internal/handheld-accessories/furlUmbrellaRunnerArchetype.test.ts](../../packages/archetypes/src/internal/handheld-accessories/furlUmbrellaRunnerArchetype.test.ts) | 35 bare |
| [packages/archetypes/src/internal/path-clearance/ofConvexCellArchetype.test.ts](../../packages/archetypes/src/internal/path-clearance/ofConvexCellArchetype.test.ts) | 41 Error |
| [packages/archetypes/src/internal/physical-properties/aboutMassArchetype.test.ts](../../packages/archetypes/src/internal/physical-properties/aboutMassArchetype.test.ts) | 48 bare |
| [packages/archetypes/src/internal/physical-properties/admitArchetypeMassRecord.test.ts](../../packages/archetypes/src/internal/physical-properties/admitArchetypeMassRecord.test.ts) | 15 Error, 25 Error |
| [packages/archetypes/src/internal/physical-properties/combineMassArchetype.test.ts](../../packages/archetypes/src/internal/physical-properties/combineMassArchetype.test.ts) | 26 bare |
| [packages/archetypes/src/internal/physical-properties/finishArchetypeMassRecord.test.ts](../../packages/archetypes/src/internal/physical-properties/finishArchetypeMassRecord.test.ts) | 20 Error, 21 Error, 22 Error |
| [packages/archetypes/src/internal/physical-properties/localProductArchetypeMassArithmetic.test.ts](../../packages/archetypes/src/internal/physical-properties/localProductArchetypeMassArithmetic.test.ts) | 19 Error, 20 Error |
| [packages/archetypes/src/internal/physical-properties/meanArchetypeMassArithmetic.test.ts](../../packages/archetypes/src/internal/physical-properties/meanArchetypeMassArithmetic.test.ts) | 34 Error |
| [packages/archetypes/src/internal/physical-properties/normalizationArchetypeMassArithmetic.test.ts](../../packages/archetypes/src/internal/physical-properties/normalizationArchetypeMassArithmetic.test.ts) | 12 Error, 13 Error, 14 Error |
| [packages/archetypes/src/internal/physical-properties/ofMassArchetype.test.ts](../../packages/archetypes/src/internal/physical-properties/ofMassArchetype.test.ts) | 118 bare, 119 bare, 120 bare, 122 bare |
| [packages/archetypes/src/internal/physical-properties/ratioArchetypeMassArithmetic.test.ts](../../packages/archetypes/src/internal/physical-properties/ratioArchetypeMassArithmetic.test.ts) | 23 Error |
| [packages/archetypes/src/internal/physical-properties/weightOfMass.test.ts](../../packages/archetypes/src/internal/physical-properties/weightOfMass.test.ts) | 22 Error |
| [packages/archetypes/src/internal/quadruped-footing/solveQuadrupedSupportPlane.test.ts](../../packages/archetypes/src/internal/quadruped-footing/solveQuadrupedSupportPlane.test.ts) | 40 bare |
| [packages/archetypes/src/internal/quadruped-placement/QuadrupedPoseAngles.test.ts](../../packages/archetypes/src/internal/quadruped-placement/QuadrupedPoseAngles.test.ts) | 54 bare |
| [packages/archetypes/src/internal/seat-geometry/createSeat.test.ts](../../packages/archetypes/src/internal/seat-geometry/createSeat.test.ts) | 81 bare |
| [packages/archetypes/src/internal/track-construction/createTrackedPath.test.ts](../../packages/archetypes/src/internal/track-construction/createTrackedPath.test.ts) | 45 bare |
| [packages/cli/src/internal/candidate/runCandidateCommand.test.ts](../../packages/cli/src/internal/candidate/runCandidateCommand.test.ts) | 90 bare, 129 bare |
| [packages/cli/src/internal/capture/openCaptureSession.test.ts](../../packages/cli/src/internal/capture/openCaptureSession.test.ts) | 67 bare, 81 bare |
| [packages/cli/src/internal/motionTake/collectMotionTakeFiles.test.ts](../../packages/cli/src/internal/motionTake/collectMotionTakeFiles.test.ts) | 52 bare |
| [packages/cli/src/internal/motionTake/prepareMotionTake.test.ts](../../packages/cli/src/internal/motionTake/prepareMotionTake.test.ts) | 93 bare |
| [packages/cli/src/internal/production/check/writeProductionCheckReceipt.test.ts](../../packages/cli/src/internal/production/check/writeProductionCheckReceipt.test.ts) | 38 bare |
| [packages/cli/src/internal/render/publishRenderAttempt.test.ts](../../packages/cli/src/internal/render/publishRenderAttempt.test.ts) | 26 bare, 28 bare, 35 bare, 36 bare, 52 bare |
| [packages/cli/src/internal/render/reserveRenderOutput.test.ts](../../packages/cli/src/internal/render/reserveRenderOutput.test.ts) | 18 bare |
| [packages/cli/src/internal/review/reviewPublishedFile.test.ts](../../packages/cli/src/internal/review/reviewPublishedFile.test.ts) | 121 bare, 147 bare, 186 bare, 305 bare |
| [packages/engine/src/composition/AutoMovieEngineCompositionContact.test.ts](../../packages/engine/src/composition/AutoMovieEngineCompositionContact.test.ts) | 594 message |
| [packages/engine/src/composition/AutoMovieEngineScheduleCut.test.ts](../../packages/engine/src/composition/AutoMovieEngineScheduleCut.test.ts) | 279 message, 280 message, 282 message, 288 message |
| [packages/engine/src/entity/AutoMovieEngineEntity.test.ts](../../packages/engine/src/entity/AutoMovieEngineEntity.test.ts) | 1207 message |
| [packages/engine/src/geometry/AutoMovieEngineGeometry.test.ts](../../packages/engine/src/geometry/AutoMovieEngineGeometry.test.ts) | 490 bare |
| [packages/engine/src/geometry/meshClearance.test.ts](../../packages/engine/src/geometry/meshClearance.test.ts) | 133 message |
| [packages/engine/src/internal/airborne-motion/airborne-shape-reduction/admit.test.ts](../../packages/engine/src/internal/airborne-motion/airborne-shape-reduction/admit.test.ts) | 15 bare |
| [packages/engine/src/internal/articulated-rig/prepareArticulatedRig.test.ts](../../packages/engine/src/internal/articulated-rig/prepareArticulatedRig.test.ts) | 530 bare, 531 bare |
| [packages/engine/src/internal/binary64/binary64Operations/adjacentFloat64.test.ts](../../packages/engine/src/internal/binary64/binary64Operations/adjacentFloat64.test.ts) | 29 bare, 30 bare |
| [packages/engine/src/internal/collision-validation/measureSceneCollision.test.ts](../../packages/engine/src/internal/collision-validation/measureSceneCollision.test.ts) | 57 bare |
| [packages/engine/src/internal/collision-validation/prepareGroups.test.ts](../../packages/engine/src/internal/collision-validation/prepareGroups.test.ts) | 47 bare, 48 bare |
| [packages/engine/src/internal/convex-hull/hullQueries/prepareNearestHullEdge.test.ts](../../packages/engine/src/internal/convex-hull/hullQueries/prepareNearestHullEdge.test.ts) | 36 bare |
| [packages/engine/src/internal/crowd-motion/prepareSteerCrowdContact.test.ts](../../packages/engine/src/internal/crowd-motion/prepareSteerCrowdContact.test.ts) | 24 bare, 25 bare, 26 bare |
| [packages/engine/src/internal/dense-linear-algebra/matrixReduction/decomposeSingularMatrix.test.ts](../../packages/engine/src/internal/dense-linear-algebra/matrixReduction/decomposeSingularMatrix.test.ts) | 37 bare, 38 bare, 39 bare, 40 bare |
| [packages/engine/src/internal/dense-linear-algebra/matrixReduction/reduceQrDesign.test.ts](../../packages/engine/src/internal/dense-linear-algebra/matrixReduction/reduceQrDesign.test.ts) | 32 bare, 33 bare, 34 bare |
| [packages/engine/src/internal/elastic-curves/pinnedElastica/preparePinnedElasticaParameter.test.ts](../../packages/engine/src/internal/elastic-curves/pinnedElastica/preparePinnedElasticaParameter.test.ts) | 21 bare, 22 bare |
| [packages/engine/src/internal/geometry-actor-reader/prepareShotObjects.test.ts](../../packages/engine/src/internal/geometry-actor-reader/prepareShotObjects.test.ts) | 23 bare, 24 bare |
| [packages/engine/src/internal/keyframes/clip-playback/prepareClipSequence.test.ts](../../packages/engine/src/internal/keyframes/clip-playback/prepareClipSequence.test.ts) | 61 bare |
| [packages/engine/src/internal/keyframes/clip-playback/prepareSampleClip.test.ts](../../packages/engine/src/internal/keyframes/clip-playback/prepareSampleClip.test.ts) | 48 bare |
| [packages/engine/src/internal/keyframes/prepareSeededSmoothNoise.test.ts](../../packages/engine/src/internal/keyframes/prepareSeededSmoothNoise.test.ts) | 35 bare |
| [packages/engine/src/internal/kinematics/forward-kinematics/prepareSkeletonRig.test.ts](../../packages/engine/src/internal/kinematics/forward-kinematics/prepareSkeletonRig.test.ts) | 89 bare |
| [packages/engine/src/internal/mesh-ray-query/createMeshRayRefitter.test.ts](../../packages/engine/src/internal/mesh-ray-query/createMeshRayRefitter.test.ts) | 107 bare |
| [packages/engine/src/internal/model-rest-geometry/placeModelPartMesh.test.ts](../../packages/engine/src/internal/model-rest-geometry/placeModelPartMesh.test.ts) | 24 bare |
| [packages/engine/src/internal/motion-hydrodynamics/hydrodynamicsPrepareResolve.test.ts](../../packages/engine/src/internal/motion-hydrodynamics/hydrodynamicsPrepareResolve.test.ts) | 39 bare, 40 bare |
| [packages/engine/src/internal/motion-oscillator/oscillatorPrepareAdvance.test.ts](../../packages/engine/src/internal/motion-oscillator/oscillatorPrepareAdvance.test.ts) | 76 bare |
| [packages/engine/src/internal/motion-planting/plantingPrepareContactMask.test.ts](../../packages/engine/src/internal/motion-planting/plantingPrepareContactMask.test.ts) | 14 bare |
| [packages/engine/src/internal/motion-planting/preparePinLegs.test.ts](../../packages/engine/src/internal/motion-planting/preparePinLegs.test.ts) | 16 bare |
| [packages/engine/src/internal/motion-stance/sampleStanceTimes.test.ts](../../packages/engine/src/internal/motion-stance/sampleStanceTimes.test.ts) | 13 bare, 14 bare |
| [packages/engine/src/internal/motion-trajectory/partition/prepareMotionTrajectoryPartitionEnd.test.ts](../../packages/engine/src/internal/motion-trajectory/partition/prepareMotionTrajectoryPartitionEnd.test.ts) | 29 bare, 30 bare, 31 bare |
| [packages/engine/src/internal/numeric-search/bracketedSearch/bracketedBisection.test.ts](../../packages/engine/src/internal/numeric-search/bracketedSearch/bracketedBisection.test.ts) | 40 bare |
| [packages/engine/src/internal/numeric-search/bracketedSearch/bracketedMinimum.test.ts](../../packages/engine/src/internal/numeric-search/bracketedSearch/bracketedMinimum.test.ts) | 37 bare |
| [packages/engine/src/internal/numeric-search/bracketedSearch/bracketedRoot.test.ts](../../packages/engine/src/internal/numeric-search/bracketedSearch/bracketedRoot.test.ts) | 25 bare, 26 bare |
| [packages/engine/src/internal/numeric-search/bracketedSearch/foldRootSearch.test.ts](../../packages/engine/src/internal/numeric-search/bracketedSearch/foldRootSearch.test.ts) | 52 bare, 53 bare |
| [packages/engine/src/internal/numeric-search/orderedMinimum.test.ts](../../packages/engine/src/internal/numeric-search/orderedMinimum.test.ts) | 51 bare |
| [packages/engine/src/internal/optimization/assignMinimumCost.test.ts](../../packages/engine/src/internal/optimization/assignMinimumCost.test.ts) | 49 bare, 50 bare |
| [packages/engine/src/internal/optimization/minimizeSimplexQuadratic.test.ts](../../packages/engine/src/internal/optimization/minimizeSimplexQuadratic.test.ts) | 106 bare, 107 bare, 108 bare |
| [packages/engine/src/internal/optimization/solveHalfPlaneProgram.test.ts](../../packages/engine/src/internal/optimization/solveHalfPlaneProgram.test.ts) | 26 bare, 27 bare, 28 bare |
| [packages/engine/src/internal/physical-geometry/readPlacedPhysicalGeometryContact.test.ts](../../packages/engine/src/internal/physical-geometry/readPlacedPhysicalGeometryContact.test.ts) | 76 bare |
| [packages/engine/src/internal/physical-impact/prepareImpactRecoil.test.ts](../../packages/engine/src/internal/physical-impact/prepareImpactRecoil.test.ts) | 31 bare |
| [packages/engine/src/internal/physical-mass-properties/hullMass.test.ts](../../packages/engine/src/internal/physical-mass-properties/hullMass.test.ts) | 29 Error |
| [packages/engine/src/internal/population-formation/selectFormationLod.test.ts](../../packages/engine/src/internal/population-formation/selectFormationLod.test.ts) | 53 bare |
| [packages/engine/src/internal/projectile-contact/findFirstProjectileContact.test.ts](../../packages/engine/src/internal/projectile-contact/findFirstProjectileContact.test.ts) | 221 bare, 226 bare |
| [packages/engine/src/internal/special-functions/ellipticIntegrals/firstKind.test.ts](../../packages/engine/src/internal/special-functions/ellipticIntegrals/firstKind.test.ts) | 26 bare |
| [packages/engine/src/internal/special-functions/ellipticIntegrals/prepareJacobi.test.ts](../../packages/engine/src/internal/special-functions/ellipticIntegrals/prepareJacobi.test.ts) | 32 bare, 33 bare |
| [packages/engine/src/internal/special-functions/ellipticIntegrals/secondKind.test.ts](../../packages/engine/src/internal/special-functions/ellipticIntegrals/secondKind.test.ts) | 23 bare |
| [packages/engine/src/internal/validation-shared/prepareValidationPose.test.ts](../../packages/engine/src/internal/validation-shared/prepareValidationPose.test.ts) | 23 bare, 24 bare |
| [packages/engine/src/math/linearAlgebra.test.ts](../../packages/engine/src/math/linearAlgebra.test.ts) | 31 bare, 66 bare, 67 bare |
| [packages/engine/src/math/rigidTransformVelocity.test.ts](../../packages/engine/src/math/rigidTransformVelocity.test.ts) | 65 bare |
| [packages/engine/src/math/scalarArithmetic.test.ts](../../packages/engine/src/math/scalarArithmetic.test.ts) | 155 bare, 184 bare, 210 bare, 211 bare, 232 bare |
| [packages/engine/src/motion/AutoMovieEngineMotionClip.test.ts](../../packages/engine/src/motion/AutoMovieEngineMotionClip.test.ts) | 600 message, 678 message |
| [packages/engine/src/motion/AutoMovieEngineMotionCrowd.test.ts](../../packages/engine/src/motion/AutoMovieEngineMotionCrowd.test.ts) | 600 message |
| [packages/engine/src/motion/AutoMovieEngineMotionFrame.test.ts](../../packages/engine/src/motion/AutoMovieEngineMotionFrame.test.ts) | 316 message, 343 message |
| [packages/engine/src/motion/AutoMovieEngineMotionPath.test.ts](../../packages/engine/src/motion/AutoMovieEngineMotionPath.test.ts) | 92 message |
| [packages/engine/src/motion/frameTurn.test.ts](../../packages/engine/src/motion/frameTurn.test.ts) | 43 bare |
| [packages/engine/src/physics/AutoMovieEngineAir.test.ts](../../packages/engine/src/physics/AutoMovieEngineAir.test.ts) | 106 bare, 107 bare |
| [packages/engine/src/physics/AutoMovieEnginePhysicalSimulation.test.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalSimulation.test.ts) | 464 bare, 472 bare |
| [packages/engine/src/soft/softClothSelfContact.test.ts](../../packages/engine/src/soft/softClothSelfContact.test.ts) | 72 bare, 73 bare |
| [packages/human/src/internal/arm/arm-bones/humanArmBonesPlace.test.ts](../../packages/human/src/internal/arm/arm-bones/humanArmBonesPlace.test.ts) | 35 bare, 36 bare, 38 bare |
| [packages/human/src/internal/foot/foot-frame/humanFootFrameOf.test.ts](../../packages/human/src/internal/foot/foot-frame/humanFootFrameOf.test.ts) | 36 bare, 37 bare, 38 bare |
| [packages/human/src/internal/hand/hand-bones/humanHandBonesOf.test.ts](../../packages/human/src/internal/hand/hand-bones/humanHandBonesOf.test.ts) | 60 bare, 61 bare, 62 bare, 63 bare, 64 bare |
| [packages/human/src/internal/leg/leg-bones/humanLegBonesOf.test.ts](../../packages/human/src/internal/leg/leg-bones/humanLegBonesOf.test.ts) | 46 bare, 47 bare, 48 bare, 49 bare, 51 bare |
| [packages/motions/src/internal/arm-shape/prepareHumanArmShapeGap.test.ts](../../packages/motions/src/internal/arm-shape/prepareHumanArmShapeGap.test.ts) | 149 bare |
| [packages/motions/src/internal/body-fit/goals/humanFitGoalsBounds.test.ts](../../packages/motions/src/internal/body-fit/goals/humanFitGoalsBounds.test.ts) | 19 bare |
| [packages/motions/src/internal/body-fit/goals/humanFitGoalsDirections.test.ts](../../packages/motions/src/internal/body-fit/goals/humanFitGoalsDirections.test.ts) | 28 bare |
| [packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsAngle.test.ts](../../packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsAngle.test.ts) | 34 bare |
| [packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsRays.test.ts](../../packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsRays.test.ts) | 33 bare |
| [packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsRows.test.ts](../../packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsRows.test.ts) | 106 bare |
| [packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsSlopes.test.ts](../../packages/motions/src/internal/body-fit/goals/prepareHumanFitGoalsSlopes.test.ts) | 67 bare |
| [packages/motions/src/internal/group-contact/prepareHumanGroupRoleSpeeds.test.ts](../../packages/motions/src/internal/group-contact/prepareHumanGroupRoleSpeeds.test.ts) | 53 bare, 54 bare |
| [packages/motions/src/internal/hand-frame/prepareReadHumanHandFrame.test.ts](../../packages/motions/src/internal/hand-frame/prepareReadHumanHandFrame.test.ts) | 120 bare |
| [packages/motions/src/internal/motion-audit-timing/prepareHumanAuditLattice.test.ts](../../packages/motions/src/internal/motion-audit-timing/prepareHumanAuditLattice.test.ts) | 37 bare, 38 bare, 39 bare |
| [packages/motions/src/internal/posture-curves/parametrizeHumanKnots.test.ts](../../packages/motions/src/internal/posture-curves/parametrizeHumanKnots.test.ts) | 49 bare |
| [packages/motions/src/internal/prehension/preparePrehensionTransport.test.ts](../../packages/motions/src/internal/prehension/preparePrehensionTransport.test.ts) | 78 bare |
| [packages/motions/src/internal/striking-timing/human-skill/resolve.test.ts](../../packages/motions/src/internal/striking-timing/human-skill/resolve.test.ts) | 42 bare |
| [packages/recovery/src/internal/camera-calibration/createRecoveryPoseModel.test.ts](../../packages/recovery/src/internal/camera-calibration/createRecoveryPoseModel.test.ts) | 28 bare |
| [packages/recovery/src/internal/camera-calibration/differentiateRecoveryMapTangent.test.ts](../../packages/recovery/src/internal/camera-calibration/differentiateRecoveryMapTangent.test.ts) | 21 bare |
| [packages/recovery/src/internal/camera-calibration/stepRecoveryMapSeedPose.test.ts](../../packages/recovery/src/internal/camera-calibration/stepRecoveryMapSeedPose.test.ts) | 30 bare |
| [packages/recovery/src/internal/camera-calibration/stepRecoveryRelativePose.test.ts](../../packages/recovery/src/internal/camera-calibration/stepRecoveryRelativePose.test.ts) | 37 bare, 38 bare |
| [packages/recovery/src/internal/camera-constraints/chooseRecoverySqpTightening.test.ts](../../packages/recovery/src/internal/camera-constraints/chooseRecoverySqpTightening.test.ts) | 32 bare |
| [packages/recovery/src/internal/camera-constraints/prepareRecoveryFeasibleReportCapacity.test.ts](../../packages/recovery/src/internal/camera-constraints/prepareRecoveryFeasibleReportCapacity.test.ts) | 30 message |
| [packages/recovery/src/internal/camera-constraints/solveRecoveryFeasibleDirection.test.ts](../../packages/recovery/src/internal/camera-constraints/solveRecoveryFeasibleDirection.test.ts) | 33 message |
| [packages/recovery/src/internal/camera-sparse-fit/createRecoveryMapMetric.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/createRecoveryMapMetric.test.ts) | 57 bare |
| [packages/recovery/src/internal/camera-sparse-fit/createRecoveryMapTriangularMetric.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/createRecoveryMapTriangularMetric.test.ts) | 27 message, 34 message |
| [packages/recovery/src/internal/camera-sparse-fit/factorRecoveryMapDesign.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/factorRecoveryMapDesign.test.ts) | 30 bare |
| [packages/recovery/src/internal/camera-sparse-fit/factorRecoveryMapMetric.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/factorRecoveryMapMetric.test.ts) | 48 bare |
| [packages/recovery/src/internal/camera-sparse-fit/linearizeRecoveryPoseResiduals.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/linearizeRecoveryPoseResiduals.test.ts) | 21 message, 22 message |
| [packages/recovery/src/internal/camera-sparse-fit/solveRecoveryMapDesign.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/solveRecoveryMapDesign.test.ts) | 38 message |
| [packages/recovery/src/internal/camera-sparse-fit/solveRecoveryMapJointStep.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/solveRecoveryMapJointStep.test.ts) | 99 message, 100 message |
| [packages/recovery/src/internal/camera-sparse-fit/updateRecoveryRegularization.test.ts](../../packages/recovery/src/internal/camera-sparse-fit/updateRecoveryRegularization.test.ts) | 47 message |
| [packages/render/src/capture/AutoMovieRenderCapture.test.ts](../../packages/render/src/capture/AutoMovieRenderCapture.test.ts) | 1846 Error |
| [packages/render/src/internal/camera-inspection/prepareInspectionCameraViewResolver.test.ts](../../packages/render/src/internal/camera-inspection/prepareInspectionCameraViewResolver.test.ts) | 114 bare, 124 bare, 127 bare, 137 bare |
| [packages/render/src/internal/capture-host/compareRounds.test.ts](../../packages/render/src/internal/capture-host/compareRounds.test.ts) | 175 bare |
| [packages/render/src/internal/draw-session/describeDrawScene.test.ts](../../packages/render/src/internal/draw-session/describeDrawScene.test.ts) | 314 bare |
| [packages/render/src/internal/inspection-identity/applyRenderInspection.test.ts](../../packages/render/src/internal/inspection-identity/applyRenderInspection.test.ts) | 106 bare, 138 bare, 326 bare, 447 bare, 458 bare, 674 bare, 1743 Error, 1750 bare |
| [packages/render/src/internal/inspection-identity/parseInspectionRequest.test.ts](../../packages/render/src/internal/inspection-identity/parseInspectionRequest.test.ts) | 118 Error, 128 Error |
| [packages/render/src/internal/inspection-identity/pickRenderInspection.test.ts](../../packages/render/src/internal/inspection-identity/pickRenderInspection.test.ts) | 208 Error |
| [packages/render/src/internal/inspection-identity/placeInspectionLabels.test.ts](../../packages/render/src/internal/inspection-identity/placeInspectionLabels.test.ts) | 76 Error |
| [packages/render/src/internal/scene-assembly/settleResourceRetirementScope.test.ts](../../packages/render/src/internal/scene-assembly/settleResourceRetirementScope.test.ts) | 61 bare |
| [packages/render/src/internal/soft-surface/buildSceneSoftProps.test.ts](../../packages/render/src/internal/soft-surface/buildSceneSoftProps.test.ts) | 133 bare |
| [packages/viewer/src/internal/inspection/inspectInspectorRequest.test.ts](../../packages/viewer/src/internal/inspection/inspectInspectorRequest.test.ts) | 57 bare, 70 bare |

## P1. Follow the result value

These 91 files access `.success` without a dotted `.errors`, `.value` or `.warnings`. Check for destructuring, unrelated success flags and helper assertions first. For migrated calls, require the expected branch and its observable payload or diagnostic. Include a warning alongside success where the contract permits one.

- [packages/archetypes/src/executable/internal/archetypeCaptureCatalog.test.ts](../../packages/archetypes/src/executable/internal/archetypeCaptureCatalog.test.ts)
- [packages/archetypes/src/internal/building-construction/addBuildingOpening.test.ts](../../packages/archetypes/src/internal/building-construction/addBuildingOpening.test.ts)
- [packages/archetypes/src/internal/building-construction/addBuildingWall.test.ts](../../packages/archetypes/src/internal/building-construction/addBuildingWall.test.ts)
- [packages/archetypes/src/internal/building-construction/addBuildingWallJoints.test.ts](../../packages/archetypes/src/internal/building-construction/addBuildingWallJoints.test.ts)
- [packages/archetypes/src/internal/building-construction/emitBuildingRoom.test.ts](../../packages/archetypes/src/internal/building-construction/emitBuildingRoom.test.ts)
- [packages/archetypes/src/internal/building-construction/emitBuildingStair.test.ts](../../packages/archetypes/src/internal/building-construction/emitBuildingStair.test.ts)
- [packages/archetypes/src/internal/building-construction/prepareBuildingStair.test.ts](../../packages/archetypes/src/internal/building-construction/prepareBuildingStair.test.ts)
- [packages/archetypes/src/internal/building-openings/createWindowArchetype.test.ts](../../packages/archetypes/src/internal/building-openings/createWindowArchetype.test.ts)
- [packages/archetypes/src/internal/equine-animation-data/EQUINE_ICELANDIC_PROFILE_TABLE.test.ts](../../packages/archetypes/src/internal/equine-animation-data/EQUINE_ICELANDIC_PROFILE_TABLE.test.ts)
- [packages/archetypes/src/internal/equine-body-placement/prepareEquinePackLoadArchetype.test.ts](../../packages/archetypes/src/internal/equine-body-placement/prepareEquinePackLoadArchetype.test.ts)
- [packages/archetypes/src/internal/equine-body-placement/prepareQuadrupedLamenessArchetype.test.ts](../../packages/archetypes/src/internal/equine-body-placement/prepareQuadrupedLamenessArchetype.test.ts)
- [packages/archetypes/src/internal/equine-flight/admitEquineJump.test.ts](../../packages/archetypes/src/internal/equine-flight/admitEquineJump.test.ts)
- [packages/archetypes/src/internal/equine-flight/planEquineFlight.test.ts](../../packages/archetypes/src/internal/equine-flight/planEquineFlight.test.ts)
- [packages/archetypes/src/internal/playground-mechanisms/rideRoundabout.test.ts](../../packages/archetypes/src/internal/playground-mechanisms/rideRoundabout.test.ts)
- [packages/archetypes/src/internal/playground-mechanisms/rideSeesaw.test.ts](../../packages/archetypes/src/internal/playground-mechanisms/rideSeesaw.test.ts)
- [packages/archetypes/src/internal/quadruped-placement/createQuadrupedRideClock.test.ts](../../packages/archetypes/src/internal/quadruped-placement/createQuadrupedRideClock.test.ts)
- [packages/archetypes/src/internal/road-vehicle-geometry/createTransitBusArchetype.test.ts](../../packages/archetypes/src/internal/road-vehicle-geometry/createTransitBusArchetype.test.ts)
- [packages/archetypes/src/internal/room-furnishing/claimFurnishingRect.test.ts](../../packages/archetypes/src/internal/room-furnishing/claimFurnishingRect.test.ts)
- [packages/archetypes/src/internal/room-furnishing/reserveFurnishingClearances.test.ts](../../packages/archetypes/src/internal/room-furnishing/reserveFurnishingClearances.test.ts)
- [packages/archetypes/src/internal/seeded-parameters/createHolsterArchetype.test.ts](../../packages/archetypes/src/internal/seeded-parameters/createHolsterArchetype.test.ts)
- [packages/archetypes/src/internal/stage-mechanisms/buildFieldGun.test.ts](../../packages/archetypes/src/internal/stage-mechanisms/buildFieldGun.test.ts)
- [packages/archetypes/src/internal/stage-mechanisms/cannonRecoil.test.ts](../../packages/archetypes/src/internal/stage-mechanisms/cannonRecoil.test.ts)
- [packages/archetypes/src/internal/stage-mechanisms/createSiegeEngineArchetype.test.ts](../../packages/archetypes/src/internal/stage-mechanisms/createSiegeEngineArchetype.test.ts)
- [packages/archetypes/src/internal/trajectory/admitRadiusTrajectoryArchetype.test.ts](../../packages/archetypes/src/internal/trajectory/admitRadiusTrajectoryArchetype.test.ts)
- [packages/archetypes/src/internal/vehicle-structures/createSpacecraftArchetype.test.ts](../../packages/archetypes/src/internal/vehicle-structures/createSpacecraftArchetype.test.ts)
- [packages/cli/src/internal/capture/readVideoPresentation.test.ts](../../packages/cli/src/internal/capture/readVideoPresentation.test.ts)
- [packages/cli/src/internal/delivery/createDeliveryAudioLog.test.ts](../../packages/cli/src/internal/delivery/createDeliveryAudioLog.test.ts)
- [packages/cli/src/internal/delivery/decodeDelivery.test.ts](../../packages/cli/src/internal/delivery/decodeDelivery.test.ts)
- [packages/cli/src/internal/delivery/decodeDeliveryAudio.test.ts](../../packages/cli/src/internal/delivery/decodeDeliveryAudio.test.ts)
- [packages/cli/src/internal/delivery/readDeliveryDecode.test.ts](../../packages/cli/src/internal/delivery/readDeliveryDecode.test.ts)
- [packages/cli/src/internal/delivery/runDeliveryAudioDecode.test.ts](../../packages/cli/src/internal/delivery/runDeliveryAudioDecode.test.ts)
- [packages/cli/src/internal/delivery/runDeliverySourceAudioDecode.test.ts](../../packages/cli/src/internal/delivery/runDeliverySourceAudioDecode.test.ts)
- [packages/cli/src/internal/render/listReleaseFindings.test.ts](../../packages/cli/src/internal/render/listReleaseFindings.test.ts)
- [packages/engine/src/analysis/AutoMovieEngineEnvironment.test.ts](../../packages/engine/src/analysis/AutoMovieEngineEnvironment.test.ts)
- [packages/engine/src/fluid/AutoMovieEngineFluid.test.ts](../../packages/engine/src/fluid/AutoMovieEngineFluid.test.ts)
- [packages/engine/src/fluid/fluidDomainValidation.test.ts](../../packages/engine/src/fluid/fluidDomainValidation.test.ts)
- [packages/engine/src/geometry/AutoMovieEngineLoftJet.test.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftJet.test.ts)
- [packages/engine/src/internal/construction-port/constructionKnownPortPoint.test.ts](../../packages/engine/src/internal/construction-port/constructionKnownPortPoint.test.ts)
- [packages/engine/src/internal/curve/engineViewOutline/distanceStations.test.ts](../../packages/engine/src/internal/curve/engineViewOutline/distanceStations.test.ts)
- [packages/engine/src/internal/loft/engineLoftReliefCompose/jet.test.ts](../../packages/engine/src/internal/loft/engineLoftReliefCompose/jet.test.ts)
- [packages/engine/src/internal/loft/engineLoftReliefCompose/phase.test.ts](../../packages/engine/src/internal/loft/engineLoftReliefCompose/phase.test.ts)
- [packages/engine/src/internal/loft/engineLoftSectionNative/lists.test.ts](../../packages/engine/src/internal/loft/engineLoftSectionNative/lists.test.ts)
- [packages/engine/src/internal/pose-admission/prepareValidatePose.test.ts](../../packages/engine/src/internal/pose-admission/prepareValidatePose.test.ts)
- [packages/engine/src/internal/solid-chart-mesh/insertSolidMeshPointsSide.test.ts](../../packages/engine/src/internal/solid-chart-mesh/insertSolidMeshPointsSide.test.ts)
- [packages/engine/src/internal/solid-construction/sampleConstructionCurvesSampleRing.test.ts](../../packages/engine/src/internal/solid-construction/sampleConstructionCurvesSampleRing.test.ts)
- [packages/engine/src/internal/solid-mesh/solidMeshFace.test.ts](../../packages/engine/src/internal/solid-mesh/solidMeshFace.test.ts)
- [packages/engine/src/physics/detectFreeFall.test.ts](../../packages/engine/src/physics/detectFreeFall.test.ts)
- [packages/engine/src/soft/plantingInstallation.test.ts](../../packages/engine/src/soft/plantingInstallation.test.ts)
- [packages/engine/src/soft/softBodyCapsuleReaction.test.ts](../../packages/engine/src/soft/softBodyCapsuleReaction.test.ts)
- [packages/engine/src/soft/softBodyConstraints.test.ts](../../packages/engine/src/soft/softBodyConstraints.test.ts)
- [packages/engine/src/soft/softBodyIndexedCloth.test.ts](../../packages/engine/src/soft/softBodyIndexedCloth.test.ts)
- [packages/motions/src/authoring/AutoMovieMotionHumanFoot.test.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanFoot.test.ts)
- [packages/motions/src/internal/airborne-motion/prepare-human-flight-bounce/prepare.test.ts](../../packages/motions/src/internal/airborne-motion/prepare-human-flight-bounce/prepare.test.ts)
- [packages/motions/src/internal/assisted-transitions/motion-human-bearing-couple/clasps.test.ts](../../packages/motions/src/internal/assisted-transitions/motion-human-bearing-couple/clasps.test.ts)
- [packages/motions/src/internal/assisted-transitions/seat/admitStationarySeat.test.ts](../../packages/motions/src/internal/assisted-transitions/seat/admitStationarySeat.test.ts)
- [packages/motions/src/internal/bowed-string-motion/prepareHumanBowHair.test.ts](../../packages/motions/src/internal/bowed-string-motion/prepareHumanBowHair.test.ts)
- [packages/motions/src/internal/floor-support/crawl/prepareBaseCrawlDescent.test.ts](../../packages/motions/src/internal/floor-support/crawl/prepareBaseCrawlDescent.test.ts)
- [packages/motions/src/internal/floor-support/recovery/prepareLieOnSurfaceFits.test.ts](../../packages/motions/src/internal/floor-support/recovery/prepareLieOnSurfaceFits.test.ts)
- [packages/motions/src/internal/foot/prepareReachable.test.ts](../../packages/motions/src/internal/foot/prepareReachable.test.ts)
- [packages/motions/src/internal/footwear/readSockFaceClearance.test.ts](../../packages/motions/src/internal/footwear/readSockFaceClearance.test.ts)
- [packages/motions/src/internal/instrument-performance/prepare-instrument-digit-fits/prepare.test.ts](../../packages/motions/src/internal/instrument-performance/prepare-instrument-digit-fits/prepare.test.ts)
- [packages/motions/src/internal/instrument-performance/prepareHumanFootPedalTransfer.test.ts](../../packages/motions/src/internal/instrument-performance/prepareHumanFootPedalTransfer.test.ts)
- [packages/motions/src/internal/jump-rope/prepareBaseRopeTranslation.test.ts](../../packages/motions/src/internal/jump-rope/prepareBaseRopeTranslation.test.ts)
- [packages/motions/src/internal/nonhuman-transport/tracked-drive/prepareTrackedShoe.test.ts](../../packages/motions/src/internal/nonhuman-transport/tracked-drive/prepareTrackedShoe.test.ts)
- [packages/motions/src/internal/object-articulation/prepareHumanDrivenProp.test.ts](../../packages/motions/src/internal/object-articulation/prepareHumanDrivenProp.test.ts)
- [packages/motions/src/internal/part-composition/partComposition.test.ts](../../packages/motions/src/internal/part-composition/partComposition.test.ts)
- [packages/motions/src/internal/performance-affect/prepare-affect/display.test.ts](../../packages/motions/src/internal/performance-affect/prepare-affect/display.test.ts)
- [packages/motions/src/internal/performance-breath/prepare-breath/admitExertion.test.ts](../../packages/motions/src/internal/performance-breath/prepare-breath/admitExertion.test.ts)
- [packages/motions/src/internal/prop-flight/prepareLaunchPropProjectile.test.ts](../../packages/motions/src/internal/prop-flight/prepareLaunchPropProjectile.test.ts)
- [packages/motions/src/internal/repeat-placement/humanStrokeArm.test.ts](../../packages/motions/src/internal/repeat-placement/humanStrokeArm.test.ts)
- [packages/motions/src/internal/snow/admitSnowGlide.test.ts](../../packages/motions/src/internal/snow/admitSnowGlide.test.ts)
- [packages/motions/src/internal/surface-glide/prepareGlideSlope.test.ts](../../packages/motions/src/internal/surface-glide/prepareGlideSlope.test.ts)
- [packages/motions/src/internal/trunk-authoring/prepareAuthoredHumanTrunkTurn.test.ts](../../packages/motions/src/internal/trunk-authoring/prepareAuthoredHumanTrunkTurn.test.ts)
- [packages/recovery/src/internal/camera-estimation/assertRecoveryCameraMapControls.test.ts](../../packages/recovery/src/internal/camera-estimation/assertRecoveryCameraMapControls.test.ts)
- [packages/recovery/src/internal/camera-estimation/assertRecoveryCameraSeedControls.test.ts](../../packages/recovery/src/internal/camera-estimation/assertRecoveryCameraSeedControls.test.ts)
- [packages/recovery/src/internal/camera-tracks/initializeRecoverySceneSeed.test.ts](../../packages/recovery/src/internal/camera-tracks/initializeRecoverySceneSeed.test.ts)
- [packages/render/src/internal/camera-inspection/observePlacedInspectionCamera.test.ts](../../packages/render/src/internal/camera-inspection/observePlacedInspectionCamera.test.ts)
- [packages/render/src/internal/capture-evidence/diffCaptureFindings.test.ts](../../packages/render/src/internal/capture-evidence/diffCaptureFindings.test.ts)
- [packages/render/src/internal/capture-host/compareRounds.test.ts](../../packages/render/src/internal/capture-host/compareRounds.test.ts)
- [packages/render/src/internal/collision-inspection/persistentCollisionWorld.test.ts](../../packages/render/src/internal/collision-inspection/persistentCollisionWorld.test.ts)
- [packages/render/src/internal/collision-inspection/prepareLazyCollisionSurface.test.ts](../../packages/render/src/internal/collision-inspection/prepareLazyCollisionSurface.test.ts)
- [packages/render/src/internal/collision-inspection/prepareLazyPosedCollisionSurface.test.ts](../../packages/render/src/internal/collision-inspection/prepareLazyPosedCollisionSurface.test.ts)
- [packages/render/src/internal/collision-inspection/readCollisionRayWinding.test.ts](../../packages/render/src/internal/collision-inspection/readCollisionRayWinding.test.ts)
- [packages/render/src/internal/diagnostic-overlays/createInspectionDiagnosticOverlay.test.ts](../../packages/render/src/internal/diagnostic-overlays/createInspectionDiagnosticOverlay.test.ts)
- [packages/render/src/internal/displayed-geometry/collectPlacedCollisionParts.test.ts](../../packages/render/src/internal/displayed-geometry/collectPlacedCollisionParts.test.ts)
- [packages/render/src/internal/draw-session/createDrawInspection.test.ts](../../packages/render/src/internal/draw-session/createDrawInspection.test.ts)
- [packages/render/src/internal/draw-session/samplePlayedTrails.test.ts](../../packages/render/src/internal/draw-session/samplePlayedTrails.test.ts)
- [packages/render/src/internal/inspection-identity/observePlacedScene.test.ts](../../packages/render/src/internal/inspection-identity/observePlacedScene.test.ts)
- [packages/render/src/internal/inspection-identity/observePlacedSceneCollisionMotion.test.ts](../../packages/render/src/internal/inspection-identity/observePlacedSceneCollisionMotion.test.ts)
- [packages/render/src/internal/inspection-identity/observePlacedSceneCollisions.test.ts](../../packages/render/src/internal/inspection-identity/observePlacedSceneCollisions.test.ts)
- [packages/render/src/internal/scene-assembly/trackScopedRetirement.test.ts](../../packages/render/src/internal/scene-assembly/trackScopedRetirement.test.ts)

## P2. Follow the callback

These 94 members have a qualified reference in a unit file but no immediate unit call in the scan. Follow the first reference into its consumer. Check the generated row count, selection by name, distinct input and expected outcome. Keep shared tables that already verify the behavior.

| First unit reference | Members |
| --- | --- |
| [packages/engine/src/architecture/AutoMovieEngineBuiltEnvironment.test.ts](../../packages/engine/src/architecture/AutoMovieEngineBuiltEnvironment.test.ts) | `AutoMovieEngineBuiltEnvironment.environmentPlacementBounds`, `AutoMovieEngineBuiltEnvironment.environmentPlacementOverlap`, `AutoMovieEngineBuiltEnvironment.environmentPlacementOverlapSweep`, `AutoMovieEngineBuiltEnvironment.environmentSupportSweep` |
| [packages/engine/src/geometry/AutoMovieEngineConstructionProfileGrid.test.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionProfileGrid.test.ts) | `AutoMovieEngineConstructionProfile.create` |
| [packages/engine/src/geometry/meshDepthSampler.test.ts](../../packages/engine/src/geometry/meshDepthSampler.test.ts) | `AutoMovieEngineGeometry.createMeshDepthSampler` |
| [packages/engine/src/geometry/radialFieldIntegration.test.ts](../../packages/engine/src/geometry/radialFieldIntegration.test.ts) | `AutoMovieEngineGeometry.integrateRadialField` |
| [packages/engine/src/geometry/subdivisionStencils.test.ts](../../packages/engine/src/geometry/subdivisionStencils.test.ts) | `AutoMovieEngineGeometry.decaySubdivisionSharpness`, `AutoMovieEngineGeometry.subdivisionEdgeSmoothness` |
| [packages/engine/src/math/rigidTransformVelocity.test.ts](../../packages/engine/src/math/rigidTransformVelocity.test.ts) | `AutoMovieEngineMath.rigidTransformVelocity` |
| [packages/engine/src/geometry/quadraticProgram.test.ts](../../packages/engine/src/geometry/quadraticProgram.test.ts) | `AutoMovieEngineMath.solveQuadraticProgram`, `AutoMovieEngineMath.prepareEqualityQuadraticProgram` |
| [packages/engine/src/motion/AutoMovieEngineMotionChain.test.ts](../../packages/engine/src/motion/AutoMovieEngineMotionChain.test.ts) | `AutoMovieEngineMotionChain.alongCurve` |
| [packages/motions/src/handling/AutoMovieMotionHumanSupportedInstrument.test.ts](../../packages/motions/src/handling/AutoMovieMotionHumanSupportedInstrument.test.ts) | `AutoMovieEnginePhysics.preparePhysicalShapeSurfaceAnchor` |
| [packages/engine/src/soft/softBodyLiveWearable.test.ts](../../packages/engine/src/soft/softBodyLiveWearable.test.ts) | `AutoMovieEngineSoftBody.productionSoftBodyUsesMovingBoundary` |
| [packages/cli/src/internal/render/renderVideoImplementation.test.ts](../../packages/cli/src/internal/render/renderVideoImplementation.test.ts) | `AutoMovieEngineSound.createLoudnessMeter` |
| [packages/engine/src/architecture/AutoMovieEngineSurfaceMaterial.test.ts](../../packages/engine/src/architecture/AutoMovieEngineSurfaceMaterial.test.ts) | `AutoMovieEngineText.compareCodeUnits` |
| [packages/engine/src/validation/AutoMovieEngineModelValidation.test.ts](../../packages/engine/src/validation/AutoMovieEngineModelValidation.test.ts) | `AutoMovieEngineModelValidation.isAutoMovieMaterialExtension` |
| [packages/engine/src/populationRuntime/AutoMovieEnginePopulationFormation.test.ts](../../packages/engine/src/populationRuntime/AutoMovieEnginePopulationFormation.test.ts) | `AutoMovieEngineMotionValidation.validateAutoMovieFormationSlotMotions` |
| [packages/motions/src/airborne/AutoMovieMotionHumanAerialJump.test.ts](../../packages/motions/src/airborne/AutoMovieMotionHumanAerialJump.test.ts) | `AutoMovieMotionHumanAerial.land` |
| [packages/motions/src/authoring/AutoMovieMotionHumanBase.test.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanBase.test.ts) | `AutoMovieMotionHumanBase.lie` |
| [packages/motions/src/authoring/AutoMovieMotionHumanGroup.test.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanGroup.test.ts) | `AutoMovieMotionHumanGroup.reactToCue` |
| [packages/motions/src/authoring/AutoMovieMotionHumanPhases.test.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanPhases.test.ts) | `AutoMovieMotionHumanPhases.pause` |
| [packages/motions/src/carrier/AutoMovieMotionHumanVehicleRiding.test.ts](../../packages/motions/src/carrier/AutoMovieMotionHumanVehicleRiding.test.ts) | `AutoMovieMotionHumanVehicleRiding.windsurf`, `AutoMovieMotionHumanVehicleRiding.rideScooter` |
| [packages/motions/src/carrying/AutoMovieMotionHumanCarrying.test.ts](../../packages/motions/src/carrying/AutoMovieMotionHumanCarrying.test.ts) | `AutoMovieMotionHumanCarrying.carryTray` |
| [packages/motions/src/climbing/AutoMovieMotionHumanLedge.test.ts](../../packages/motions/src/climbing/AutoMovieMotionHumanLedge.test.ts) | `AutoMovieMotionHumanLedge.mantle`, `AutoMovieMotionHumanLedge.climbUp` |
| [packages/motions/src/dressing/AutoMovieMotionHumanWardrobe.test.ts](../../packages/motions/src/dressing/AutoMovieMotionHumanWardrobe.test.ts) | `AutoMovieMotionHumanWardrobe.dressHat`, `AutoMovieMotionHumanWardrobe.dressGlasses` |
| [packages/motions/src/everyday/AutoMovieMotionHumanSeatedTransitions.test.ts](../../packages/motions/src/everyday/AutoMovieMotionHumanSeatedTransitions.test.ts) | `AutoMovieMotionHumanEveryday.headTilt` |
| [packages/motions/src/floor/AutoMovieMotionHumanFloor.test.ts](../../packages/motions/src/floor/AutoMovieMotionHumanFloor.test.ts) | `AutoMovieMotionHumanFloor.bearCrawl`, `AutoMovieMotionHumanFloor.lieStill`, `AutoMovieMotionHumanFloor.sitSideways`, `AutoMovieMotionHumanFloor.forwardRoll`, `AutoMovieMotionHumanFloor.backwardRoll` |
| [packages/motions/src/handling/AutoMovieMotionHumanHandlingDraw.test.ts](../../packages/motions/src/handling/AutoMovieMotionHumanHandlingDraw.test.ts) | `AutoMovieMotionHumanHandling.drawFromCarrier`, `AutoMovieMotionHumanHandling.putDownAperture` |
| [packages/motions/src/sport/AutoMovieMotionHumanSport.test.ts](../../packages/motions/src/sport/AutoMovieMotionHumanSport.test.ts) | `AutoMovieMotionHumanGait.sprint` |
| [packages/motions/src/everyday/AutoMovieMotionHumanNonContactCuts.test.ts](../../packages/motions/src/everyday/AutoMovieMotionHumanNonContactCuts.test.ts) | `AutoMovieMotionHumanGait.run` |
| [packages/motions/src/locomotion/AutoMovieMotionHumanGait.test.ts](../../packages/motions/src/locomotion/AutoMovieMotionHumanGait.test.ts) | `AutoMovieMotionHumanGait.approach` |
| [packages/motions/src/reaction/AutoMovieMotionHumanReaction.test.ts](../../packages/motions/src/reaction/AutoMovieMotionHumanReaction.test.ts) | `AutoMovieMotionHumanReaction.slapped`, `AutoMovieMotionHumanReaction.grabbed`, `AutoMovieMotionHumanReaction.pushed`, `AutoMovieMotionHumanReaction.leanBack` |
| [packages/motions/src/sport/AutoMovieMotionHumanAquatic.test.ts](../../packages/motions/src/sport/AutoMovieMotionHumanAquatic.test.ts) | `AutoMovieMotionHumanAquatic.treadWater`, `AutoMovieMotionHumanAquatic.floating` |
| [packages/motions/src/sport/AutoMovieMotionHumanCourt.test.ts](../../packages/motions/src/sport/AutoMovieMotionHumanCourt.test.ts) | `AutoMovieMotionHumanCourt.guard` |
| [packages/motions/src/sport/AutoMovieMotionHumanThrowing.test.ts](../../packages/motions/src/sport/AutoMovieMotionHumanThrowing.test.ts) | `AutoMovieMotionHumanThrowing.throwBall`, `AutoMovieMotionHumanThrowing.strideThrow` |
| [packages/motions/src/striking/AutoMovieMotionHumanMelee.test.ts](../../packages/motions/src/striking/AutoMovieMotionHumanMelee.test.ts) | `AutoMovieMotionHumanMelee.knifeSlash`, `AutoMovieMotionHumanMelee.knifeBackslash` |
| [packages/motions/src/striking/AutoMovieMotionHumanStageFight.test.ts](../../packages/motions/src/striking/AutoMovieMotionHumanStageFight.test.ts) | `AutoMovieMotionHumanStageFight.backhand`, `AutoMovieMotionHumanStageFight.poke`, `AutoMovieMotionHumanStageFight.shove`, `AutoMovieMotionHumanStageFight.stageSlap` |
| [packages/motions/src/internal/striking-actions/prepareHumanStrikeDefend.test.ts](../../packages/motions/src/internal/striking-actions/prepareHumanStrikeDefend.test.ts) | `AutoMovieMotionHumanStrike.guard`, `AutoMovieMotionHumanStrike.defend` |
| [packages/motions/src/striking/AutoMovieMotionHumanStrikeRows.test.ts](../../packages/motions/src/striking/AutoMovieMotionHumanStrikeRows.test.ts) | `AutoMovieMotionHumanStrike.jab`, `AutoMovieMotionHumanStrike.cross`, `AutoMovieMotionHumanStrike.leadHook`, `AutoMovieMotionHumanStrike.rearHook`, `AutoMovieMotionHumanStrike.leadUppercut`, `AutoMovieMotionHumanStrike.rearUppercut`, `AutoMovieMotionHumanStrike.chainPunch`, `AutoMovieMotionHumanStrike.rearChainPunch`, `AutoMovieMotionHumanStrike.backfist`, `AutoMovieMotionHumanStrike.hammerfist`, `AutoMovieMotionHumanStrike.palmHeel`, `AutoMovieMotionHumanStrike.horizontalElbow`, `AutoMovieMotionHumanStrike.risingElbow`, `AutoMovieMotionHumanStrike.descendingElbow`, `AutoMovieMotionHumanStrike.spinningElbow`, `AutoMovieMotionHumanStrike.spinningBackfist`, `AutoMovieMotionHumanStrike.headbutt`, `AutoMovieMotionHumanStrike.sideKick`, `AutoMovieMotionHumanStrike.backKick`, `AutoMovieMotionHumanStrike.hookKick`, `AutoMovieMotionHumanStrike.crescentKick`, `AutoMovieMotionHumanStrike.meiaLuaDeFrente`, `AutoMovieMotionHumanStrike.armada`, `AutoMovieMotionHumanStrike.axeKick`, `AutoMovieMotionHumanStrike.stomp`, `AutoMovieMotionHumanStrike.legSweep`, `AutoMovieMotionHumanStrike.spinningHookKick`, `AutoMovieMotionHumanStrike.jumpingSideKick`, `AutoMovieMotionHumanStrike.roundKick`, `AutoMovieMotionHumanStrike.switchKick`, `AutoMovieMotionHumanStrike.pushKick`, `AutoMovieMotionHumanStrike.teep`, `AutoMovieMotionHumanStrike.leadKnee`, `AutoMovieMotionHumanStrike.rearKnee` |
| [packages/motions/src/internal/coupled-choreography/humanCoupledSupportWalk.test.ts](../../packages/motions/src/internal/coupled-choreography/humanCoupledSupportWalk.test.ts) | `AutoMovieMotionHumanSocial.supportedWalk` |
| [packages/motions/src/touch/AutoMovieMotionHumanTouch.test.ts](../../packages/motions/src/touch/AutoMovieMotionHumanTouch.test.ts) | `AutoMovieMotionHumanTouch.kiss` |
