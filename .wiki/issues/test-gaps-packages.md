# Host and support packages member review

The [test inventory](test-gaps.md) defines the priorities, expected checks and limits for `eb42b712d1`. These 520 members in 118 files have no qualified unit reference in that scan. Trace the named member through helpers, registries and parameter tables before adding a case. Record an existing assertion or add a discriminating one at the owner.

A suffix gives the first alternate reference found in this order. H points to integration or SDK fixtures, S to an internal test helper and C to a Motion capture case. An unmarked name has no matching alternate reference in those searches. A reference alone says nothing about execution or the assertion.

| Area | Members | Unit references | Direct unit calls | Host references | Capture references |
| --- | ---: | ---: | ---: | ---: | ---: |
| cli | 50 | 3 | 3 | 2 | 0 |
| evidence | 1 | 0 | 0 | 0 | 0 |
| ingest | 10 | 2 | 2 | 0 | 0 |
| recovery | 225 | 0 | 0 | 0 | 0 |
| render | 300 | 83 | 83 | 2 | 0 |
| template | 4 | 3 | 3 | 2 | 0 |
| viewer | 25 | 4 | 4 | 0 | 0 |

## cli

| Source under `packages/cli/src` | Members to trace |
| --- | --- |
| [build/AutoMovieCliBuild.ts](../../packages/cli/src/build/AutoMovieCliBuild.ts) | `build` |
| [candidate/AutoMovieCliCandidate.ts](../../packages/cli/src/candidate/AutoMovieCliCandidate.ts) | `run`, `update`, `outcome`, `rate` |
| [capture/AutoMovieCliCapture.ts](../../packages/cli/src/capture/AutoMovieCliCapture.ts) | `capture`, `readRetainedFrames`, `launchChromium`, `planChromiumLaunch`, `readHostOptions`, `readVideoProbe` |
| [capture/AutoMovieCliCaptureHost.ts](../../packages/cli/src/capture/AutoMovieCliCaptureHost.ts) | `open` |
| [command/AutoMovieCliCommand.ts](../../packages/cli/src/command/AutoMovieCliCommand.ts) | `readArguments`, `run` |
| [delivery/AutoMovieCliDelivery.ts](../../packages/cli/src/delivery/AutoMovieCliDelivery.ts) | `readProbe`, `decode`, `referenceDecode` |
| [ffmpeg/AutoMovieCliFfmpeg.ts](../../packages/cli/src/ffmpeg/AutoMovieCliFfmpeg.ts) | `resolve`, `run` |
| [inspect/AutoMovieCliInspect.ts](../../packages/cli/src/inspect/AutoMovieCliInspect.ts) | `readHostOptions`, `formatUrl`, `inspect`, `servePage` |
| [motionTake/AutoMovieCliMotionTake.ts](../../packages/cli/src/motionTake/AutoMovieCliMotionTake.ts) | `open` (H), `run` (H) |
| [page/AutoMovieCliPage.ts](../../packages/cli/src/page/AutoMovieCliPage.ts) | `findFreePort`, `serveDrawPage` |
| [physics/AutoMovieCliPhysics.ts](../../packages/cli/src/physics/AutoMovieCliPhysics.ts) | `run` |
| [production/AutoMovieCliProduction.ts](../../packages/cli/src/production/AutoMovieCliProduction.ts) | `readRevision`, `runCheck`, `loadModule` |
| [production/AutoMovieCliProductionPage.ts](../../packages/cli/src/production/AutoMovieCliProductionPage.ts) | `writeModulePage`, `planViteConfig` |
| [render/AutoMovieCliRender.ts](../../packages/cli/src/render/AutoMovieCliRender.ts) | `readOptions`, `renderVideo`, `render` |
| [review/AutoMovieCliReview.ts](../../packages/cli/src/review/AutoMovieCliReview.ts) | `review`, `reviewFile`, `recordPlayback` |
| [scaffold/AutoMovieCliScaffold.ts](../../packages/cli/src/scaffold/AutoMovieCliScaffold.ts) | `deriveProjectName`, `readAddArguments`, `readCreateArguments`, `renderNextSteps`, `promptProjectName`, `selectProjectName` |
| [testing/AutoMovieCliTest.ts](../../packages/cli/src/testing/AutoMovieCliTest.ts) | `run`, `select` |

## evidence

| Source under `packages/evidence/src` | Members to trace |
| --- | --- |
| [config/AutoMovieEvidenceConfig.ts](../../packages/evidence/src/config/AutoMovieEvidenceConfig.ts) | `create` |

## ingest

| Source under `packages/ingest/src` | Members to trace |
| --- | --- |
| [audio/AutoMovieIngestAudio.ts](../../packages/ingest/src/audio/AutoMovieIngestAudio.ts) | `admitReceipt` |
| [document/AutoMovieIngestDocument.ts](../../packages/ingest/src/document/AutoMovieIngestDocument.ts) | `ingestDocument`, `humanoidSkeleton` |
| [font/AutoMovieIngestFont.ts](../../packages/ingest/src/font/AutoMovieIngestFont.ts) | `decode` |
| [image/AutoMovieIngestPpmImage.ts](../../packages/ingest/src/image/AutoMovieIngestPpmImage.ts) | `decode` |
| [model/AutoMovieIngestExternalModel.ts](../../packages/ingest/src/model/AutoMovieIngestExternalModel.ts) | `isProfile`, `inspectBytes`, `adoptMotion` |

## recovery

| Source under `packages/recovery/src` | Members to trace |
| --- | --- |
| [compilation/AutoMovieRecoveryCompilation.ts](../../packages/recovery/src/compilation/AutoMovieRecoveryCompilation.ts) | `compileImageLoft`, `compileSupportLoft` |
| [curves/AutoMovieRecoveryCompactApproximation.ts](../../packages/recovery/src/curves/AutoMovieRecoveryCompactApproximation.ts) | `evaluate`, `storedScalars`, `approximate` |
| [curves/AutoMovieRecoveryConicApproximation.ts](../../packages/recovery/src/curves/AutoMovieRecoveryConicApproximation.ts) | `cubicCriticalParameters`, `evaluate`, `distance`, `cross`, `validate`, `approximateAhn`, `approximateGhosh`, `balanceGhoshApproximation`, `displaceGhoshApproximation` |
| [curves/AutoMovieRecoveryCurveConversion.ts](../../packages/recovery/src/curves/AutoMovieRecoveryCurveConversion.ts) | `convertCurve`, `convertBundle`, `rebindRecoveryCurveAuthorities` |
| [fitting/AutoMovieRecoveryBezierFit.ts](../../packages/recovery/src/fitting/AutoMovieRecoveryBezierFit.ts) | `fit` |
| [fitting/AutoMovieRecoveryChartFit.ts](../../packages/recovery/src/fitting/AutoMovieRecoveryChartFit.ts) | `fit` |
| [fitting/AutoMovieRecoveryFitting.ts](../../packages/recovery/src/fitting/AutoMovieRecoveryFitting.ts) | `fitImageLoft`, `fitSupportLoft` |
| [fitting/AutoMovieRecoveryProfileFitting.ts](../../packages/recovery/src/fitting/AutoMovieRecoveryProfileFitting.ts) | `fitImageProfiles`, `fitScalarProfiles`, `selectScalarIntervals` |
| [geometry/AutoMovieRecoveryCameraGeometry.ts](../../packages/recovery/src/geometry/AutoMovieRecoveryCameraGeometry.ts) | `fitEpipolarMatrix`, `fitHomography`, `measureEpipolarErrors`, `measureHomographyErrors`, `scoreCameraResiduals`, `requiredCameraTrials`, `refineEpipolarModel`, `sampleCameraIndices`, `selectCameraPose`, `calibrateEpipolarMatrix`, `fitEpipolarConsensus`, `fitHomographyConsensus`, `fitResectionConsensus`, `fitResectionDesign`, `refineResection`, `refineCameraPose`, `normalizeImagePoints`, `triangulateCameraPoint` |
| [geometry/AutoMovieRecoveryChartMap.ts](../../packages/recovery/src/geometry/AutoMovieRecoveryChartMap.ts) | `parameterize` |
| [geometry/AutoMovieRecoveryChartSurface.ts](../../packages/recovery/src/geometry/AutoMovieRecoveryChartSurface.ts) | `fit` |
| [geometry/AutoMovieRecoveryGeometry.ts](../../packages/recovery/src/geometry/AutoMovieRecoveryGeometry.ts) | `to2`, `cutExact`, `prepareCutExact`, `critical`, `planeFrame`, `sourceOrientation` |
| [geometry/AutoMovieRecoveryOpenSlabGraph.ts](../../packages/recovery/src/geometry/AutoMovieRecoveryOpenSlabGraph.ts) | `prepare` |
| [geometry/AutoMovieRecoveryScalarIndex.ts](../../packages/recovery/src/geometry/AutoMovieRecoveryScalarIndex.ts) | `create` |
| [geometry/AutoMovieRecoveryShape.ts](../../packages/recovery/src/geometry/AutoMovieRecoveryShape.ts) | `analyzeMultiBoundarySurface`, `prepareImageChart`, `bindSavedSectionCuts`, `collectContourFaceSupport`, `extractMeshSections`, `observeOrderedCuts`, `observeSection`, `observeSourceSlabs`, `observeSourceTerminals`, `prepareChartLeafBoundary`, `prepareCriticalBrackets`, `prepareDiskBoundary`, `prepareImageSupports`, `prepareMeshIncidence`, `refineChartBoundaryChords` |
| [geometry/AutoMovieRecoverySlabGraph.ts](../../packages/recovery/src/geometry/AutoMovieRecoverySlabGraph.ts) | `observe`, `prepare` |
| [observation/AutoMovieRecoveryCameraMap.ts](../../packages/recovery/src/observation/AutoMovieRecoveryCameraMap.ts) | `admitCameraMap`, `admitCameraPair`, `admitCameraScene`, `createCameraChart`, `createCameraEstimate`, `createCameraMap`, `createCameraScene`, `createImageDirectionSolver`, `createPoseModel`, `linearizeFeasibleMap`, `linearizePoseResiduals`, `projectMapPoint`, `refineCameraMap`, `refineCameraMapFeasible`, `solveMapDesign`, `solveMapJointStep`, `stepRelativePose`, `collectSceneSupport`, `completeSceneCheckpoint`, `createSceneSeedReportObserver`, `evaluateScenePoint`, `growSceneLandmarks`, `factorMapMetric`, `mixFeasibleSqpStep`, `admitMapCurvature`, `assembleMapCurvature`, `assertSceneLinearRetention`, `createFeasibleDiagnostics`, `createFeasibleSqpArc`, `createMapMetric`, `createMapTriangularMetric`, `describeSceneRegistration`, `differentiateMapProjection`, `factorMapCurvature`, `factorMapDesign`, `isMapIdentityGauge`, `measureFeasibleArithmetic`, `predictMapDecrease`, `prepareCheckpointReportCapacity`, `prepareFeasibleMapReporting`, `prepareFeasibleMapWork`, `prepareFeasibleReportCapacity`, `prepareMapJointBlocks`, `prepareSceneFeasibleRouting`, `prepareSceneReportCapacity`, `stepMapPose`, `stepMapSeedPose`, `updateRegularization`, `chooseSqpTightening`, `copyUntiltedEstimate`, `createMapTangent`, `differentiateMapTangent`, `isCameraNumericalRefusal`, `solveFeasibleDirection`, `spendSceneWork`, `validateMapMetricScales`, `validateMapMetricRow`, `refineFeasibleState`, `selectFeasibleTrial` |
| [observation/AutoMovieRecoveryEventCurve.ts](../../packages/recovery/src/observation/AutoMovieRecoveryEventCurve.ts) | `controls`, `fullparentControls`, `same`, `fromCurve`, `knots`, `endpointAuthority`, `portion`, `reverse`, `piece`, `evaluate`, `concatenate`, `line`, `rotateAtKnot` |
| [observation/AutoMovieRecoveryMeshSections.ts](../../packages/recovery/src/observation/AutoMovieRecoveryMeshSections.ts) | `extract` |
| [observation/AutoMovieRecoveryObservation.ts](../../packages/recovery/src/observation/AutoMovieRecoveryObservation.ts) | `extractImageFeatures`, `linkCameraTracks`, `observeCameraSet`, `estimateCameraMap`, `estimateCameraPair`, `estimateCameraScene`, `observeMesh`, `observeAtlas`, `observeImages`, `observePolyline`, `observeSections`, `observeSlabs`, `prepareInput`, `resumeContours`, `transportChart`, `prepareAtlasObservationSource`, `observeAtlasCreases`, `observeAtlasFeatures`, `observeAtlasChart`, `publishAtlasObservation`, `reconcileChartBoundaryNetwork`, `prepareAnnularChart`, `prepareDiskChart`, `analyzeMultiBoundaryChart`, `prepareChartCollar`, `collectChartAreaObservations`, `assembleChartBatch`, `streamChartFitRows`, `assembleRecoveryChart`, `createChartBoundary`, `augmentChartBoundaryNetwork`, `bindChartBoundaryNetwork`, `createChartBoundaryNetworkRegistry`, `solveChartBox`, `relateChartControls`, `prepareChartFit`, `createChartFitReport`, `createFeatureChartCuts`, `solveChartFit`, `createChartFitSystem`, `assembleChartLeaf`, `createChartLeafControls`, `fitChartLeaf`, `createChartPhysicalJet`, `closeChartRefinement`, `createEventRegion`, `createEventRegionCells`, `createEventRegionPorts`, `createEventRegionSource`, `createEventRegionTopology`, `computeAtlasObservationNormals`, `extractFeatureChartSeams`, `subdivideFeatureChartCuts`, `inspectFeatureChartTopology`, `prepareFeatureChart`, `createObservationPolicy`, `encodeDiagnosticNumber`, `filterImageGaussian`, `computeReachableChartBox` |
| [observation/AutoMovieRecoveryOrderedLineage.ts](../../packages/recovery/src/observation/AutoMovieRecoveryOrderedLineage.ts) | `observeCuts`, `bindSavedFits` |
| [observation/AutoMovieRecoveryTrackLineage.ts](../../packages/recovery/src/observation/AutoMovieRecoveryTrackLineage.ts) | `triangulateSceneTrack`, `matchImageFeatures`, `initializeSceneSeed` |
| [reconstruction/AutoMovieRecoveryOpenContinuation.ts](../../packages/recovery/src/reconstruction/AutoMovieRecoveryOpenContinuation.ts) | `observe`, `prepareSlabGraph` |
| [reconstruction/AutoMovieRecoveryOpenRun.ts](../../packages/recovery/src/reconstruction/AutoMovieRecoveryOpenRun.ts) | `describeOpenRun`, `prepareLocalContinuation`, `reconstructOpen`, `prepareOpenRuns`, `normalizePath` |
| [reconstruction/AutoMovieRecoveryReconstruction.ts](../../packages/recovery/src/reconstruction/AutoMovieRecoveryReconstruction.ts) | `applyAnalyticPublication`, `assembleFieldComplex`, `compileAtlas`, `compileEventDomain`, `compileNativeNamedChart`, `prepareAnnularChart`, `realizeAnalyticDomains`, `realizeTensorFamilies`, `reconstructModel`, `describeDomains`, `describeNamedDomains`, `reconstructRecovery` |

## render

| Source under `packages/render/src` | Members to trace |
| --- | --- |
| [audio/AutoMovieRenderAudio.ts](../../packages/render/src/audio/AutoMovieRenderAudio.ts) | `admitDialogue`, `encodeWavPcm16`, `mixFilmSound`, `planDialogueMouths`, `measureDialogueLipSync` |
| [caption/AutoMovieRenderCaption.ts](../../packages/render/src/caption/AutoMovieRenderCaption.ts) | `beatCaptions`, `isWebVttIdentifier`, `parseLanguage`, `serializeWebVttIdentifier`, `planSidecar`, `renderSidecar`, `sliceSidecar` |
| [capture/AutoMovieRenderCapture.ts](../../packages/render/src/capture/AutoMovieRenderCapture.ts) | `compareWorldRoots`, `resolveCue`, `planReviewFrames`, `planVideoFrames`, `assertClock`, `planUrl` |
| [capture/AutoMovieRenderCaptureRecord.ts](../../packages/render/src/capture/AutoMovieRenderCaptureRecord.ts) | `ownedFiles`, `comparison`, `observe` |
| [capture/AutoMovieRenderMedia.ts](../../packages/render/src/capture/AutoMovieRenderMedia.ts) | `guidePasses` |
| [delivery/AutoMovieRenderDelivery.ts](../../packages/render/src/delivery/AutoMovieRenderDelivery.ts) | `auditDecodedFrames`, `auditEncodedPresentation`, `assertAacProfile`, `assertVideoProfile`, `assertPngPicture`, `resolvePngProfile` |
| [delivery/AutoMovieRenderPoseKeypointSidecar.ts](../../packages/render/src/delivery/AutoMovieRenderPoseKeypointSidecar.ts) | `plan`, `render` |
| [delivery/AutoMovieRenderVideo.ts](../../packages/render/src/delivery/AutoMovieRenderVideo.ts) | `frameRate`, `planAlphaWrap`, `planVideoEncoding` |
| [draw/AutoMovieRenderDraw.ts](../../packages/render/src/draw/AutoMovieRenderDraw.ts) | `admitControlPasses`, `planCall`, `planLayers`, `planPicture`, `composeLayers`, `bindAutoMovieDrawSceneSoftProps`, `isAutoMoviePlainBeautyRequest`, `selectAutoMovieDrawSubject` |
| [film/AutoMovieRenderFilm.ts](../../packages/render/src/film/AutoMovieRenderFilm.ts) | `empty` |
| [film/AutoMovieRenderSequence.ts](../../packages/render/src/film/AutoMovieRenderSequence.ts) | `plan`, `planChunked` |
| [picture/AutoMovieRenderRasterSheet.ts](../../packages/render/src/picture/AutoMovieRenderRasterSheet.ts) | `caption`, `wrap`, `lines` |
| [renderBudgetPreflight/AutoMovieRenderBudgetPreflight.ts](../../packages/render/src/renderBudgetPreflight/AutoMovieRenderBudgetPreflight.ts) | `auditObservation`, `targetRendererOfGraphics`, `targetSettingsOfShot`, `selectBudget`, `budgetEvidence`, `budgetRefusal` |
| [scene/AutoMovieRenderAnalysisOverlay.ts](../../packages/render/src/scene/AutoMovieRenderAnalysisOverlay.ts) | `build` |
| [scene/AutoMovieRenderCollisionSource.ts](../../packages/render/src/scene/AutoMovieRenderCollisionSource.ts) | `bindInstances`, `bindAssembly`, `assemblyContacts`, `assembly`, `assemblyGroups`, `assemblyBuilt`, `bindJointedBody`, `jointedBody`, `instances`, `cord` |
| [scene/AutoMovieRenderDetailNormalShading.ts](../../packages/render/src/scene/AutoMovieRenderDetailNormalShading.ts) | `apply`, `createShaderPatch`, `spliceTangentNormal` |
| [scene/AutoMovieRenderDualQuaternionSkinning.ts](../../packages/render/src/scene/AutoMovieRenderDualQuaternionSkinning.ts) | `of` |
| [scene/AutoMovieRenderEffect.ts](../../packages/render/src/scene/AutoMovieRenderEffect.ts) | `buildInstancedEffect` |
| [scene/AutoMovieRenderFilmResponseStage.ts](../../packages/render/src/scene/AutoMovieRenderFilmResponseStage.ts) | `planGlare`, `resolveBeautyComposition` |
| [scene/AutoMovieRenderFilmShading.ts](../../packages/render/src/scene/AutoMovieRenderFilmShading.ts) | `bakeProbes` |
| [scene/AutoMovieRenderFluidSurface.ts](../../packages/render/src/scene/AutoMovieRenderFluidSurface.ts) | `buildSprayObject`, `buildFluidSurfaceObject` |
| [scene/AutoMovieRenderFormation.ts](../../packages/render/src/scene/AutoMovieRenderFormation.ts) | `prepareInstancedFormation` |
| [scene/AutoMovieRenderFormationCycle.ts](../../packages/render/src/scene/AutoMovieRenderFormationCycle.ts) | `formationCycleGait`, `prepareFormationCycle`, `applyFormationCycleCadence`, `prepareApplyFormationCycleCadence`, `formationCycleOf` |
| [scene/AutoMovieRenderGeometryPhysicalVertices.ts](../../packages/render/src/scene/AutoMovieRenderGeometryPhysicalVertices.ts) | `read`, `writeOwned` |
| [scene/AutoMovieRenderHumanCartoon.ts](../../packages/render/src/scene/AutoMovieRenderHumanCartoon.ts) | `buildFace` |
| [scene/AutoMovieRenderHumanPolygon.ts](../../packages/render/src/scene/AutoMovieRenderHumanPolygon.ts) | `buildPresentation`, `createFigure`, `buildInstancedTracks`, `selectTrackDetailLevel`, `filterTrackBones`, `planTrackPages`, `evaluateTrackPose` |
| [scene/AutoMovieRenderImportedModel.ts](../../packages/render/src/scene/AutoMovieRenderImportedModel.ts) | `create`, `mapHumanoidBones` |
| [scene/AutoMovieRenderInspection.ts](../../packages/render/src/scene/AutoMovieRenderInspection.ts) | `observeRendererFrame`, `applySection`, `applyShade`, `prepareShadeDraw`, `focus`, `planTrailTimes` |
| [scene/AutoMovieRenderInspectionCamera.ts](../../packages/render/src/scene/AutoMovieRenderInspectionCamera.ts) | `measureFrameEdgeSurface`, `recordedProjectionKey` |
| [scene/AutoMovieRenderInspectionGeometry.ts](../../packages/render/src/scene/AutoMovieRenderInspectionGeometry.ts) | `measureBounds`, `measureEdges`, `measurePaths`, `measureDefects`, `measureMeshes` |
| [scene/AutoMovieRenderInspectionMarks.ts](../../packages/render/src/scene/AutoMovieRenderInspectionMarks.ts) | `choose`, `mergeLegends`, `selectDiagnostics` |
| [scene/AutoMovieRenderInspectionMaterial.ts](../../packages/render/src/scene/AutoMovieRenderInspectionMaterial.ts) | `colorObjects` |
| [scene/AutoMovieRenderInspectionOverlay.ts](../../packages/render/src/scene/AutoMovieRenderInspectionOverlay.ts) | `createDots` |
| [scene/AutoMovieRenderInspectionPath.ts](../../packages/render/src/scene/AutoMovieRenderInspectionPath.ts) | `pathOf`, `list` |
| [scene/AutoMovieRenderInspectionRequest.ts](../../packages/render/src/scene/AutoMovieRenderInspectionRequest.ts) | `formatView` |
| [scene/AutoMovieRenderInstanceSet.ts](../../packages/render/src/scene/AutoMovieRenderInstanceSet.ts) | `buildInstancedInstanceSet`, `prepareInstancedInstanceSet` |
| [scene/AutoMovieRenderMaterial.ts](../../packages/render/src/scene/AutoMovieRenderMaterial.ts) | `addShaderPatch`, `applyShaderPatches` (S), `applyPracticalSurfaceMaterials`, `createDefault` |
| [scene/AutoMovieRenderMaterialOverlayShading.ts](../../packages/render/src/scene/AutoMovieRenderMaterialOverlayShading.ts) | `apply` |
| [scene/AutoMovieRenderMedium.ts](../../packages/render/src/scene/AutoMovieRenderMedium.ts) | `apply` |
| [scene/AutoMovieRenderProceduralShading.ts](../../packages/render/src/scene/AutoMovieRenderProceduralShading.ts) | `applySurface` |
| [scene/AutoMovieRenderReliefWeightShading.ts](../../packages/render/src/scene/AutoMovieRenderReliefWeightShading.ts) | `createShaderPatch`, `apply` |
| [scene/AutoMovieRenderSceneDeliveryCrop.ts](../../packages/render/src/scene/AutoMovieRenderSceneDeliveryCrop.ts) | `apply`, `read` |
| [scene/AutoMovieRenderSceneEnvironment.ts](../../packages/render/src/scene/AutoMovieRenderSceneEnvironment.ts) | `applySceneEnvironment`, `applySceneFog` |
| [scene/AutoMovieRenderSceneFramebuffer.ts](../../packages/render/src/scene/AutoMovieRenderSceneFramebuffer.ts) | `readDestinationEncoding` |
| [scene/AutoMovieRenderSceneLayout.ts](../../packages/render/src/scene/AutoMovieRenderSceneLayout.ts) | `captureMetricFrame`, `buildScene` |
| [scene/AutoMovieRenderSceneLighting.ts](../../packages/render/src/scene/AutoMovieRenderSceneLighting.ts) | `applyLightState` |
| [scene/AutoMovieRenderSceneMotion.ts](../../packages/render/src/scene/AutoMovieRenderSceneMotion.ts) | `invalidateSkinnedPose`, `applyRigLocals`, `createPhysicalPoseAdapter`, `applyTransform`, `applyExpression`, `expressionChannels`, `framed`, `prepareObjectMotion`, `prepareObjectMotions`, `applyLightMotion` |
| [scene/AutoMovieRenderSceneRenderMode.ts](../../packages/render/src/scene/AutoMovieRenderSceneRenderMode.ts) | `apply`, `guardRetirement`, `restoreOnce` |
| [scene/AutoMovieRenderSceneResource.ts](../../packages/render/src/scene/AutoMovieRenderSceneResource.ts) | `releaseRenderer`, `createSubtreeRetirement`, `constructOwnedResources`, `reportRetirement` |
| [scene/AutoMovieRenderSceneShadow.ts](../../packages/render/src/scene/AutoMovieRenderSceneShadow.ts) | `guardRetirement`, `applyParticipation`, `readCubeDepth`, `retireCubeDepth` |
| [scene/AutoMovieRenderSceneSpace.ts](../../packages/render/src/scene/AutoMovieRenderSceneSpace.ts) | `buildObject` |
| [scene/AutoMovieRenderSceneTexture.ts](../../packages/render/src/scene/AutoMovieRenderSceneTexture.ts) | `readSource`, `readRenderTarget`, `readTransmissionTarget` |
| [scene/AutoMovieRenderSemanticMask.ts](../../packages/render/src/scene/AutoMovieRenderSemanticMask.ts) | `auditScene`, `apply`, `attach`, `of`, `colorForIndex` |
| [scene/AutoMovieRenderSubjectViewpoint.ts](../../packages/render/src/scene/AutoMovieRenderSubjectViewpoint.ts) | `updateComparisonCamera`, `autoMovieViewerSubjectKey`, `parseAutoMovieViewerSubjectKey`, `autoMovieViewerTurntableViewpoints`, `applyAutoMovieViewerSubjectPose`, `captureAutoMovieViewerSubjectView`, `poseFromHeading` |
| [scene/AutoMovieRenderSubsurfaceShading.ts](../../packages/render/src/scene/AutoMovieRenderSubsurfaceShading.ts) | `apply` |
| [scene/AutoMovieRenderSurfaceGraphic.ts](../../packages/render/src/scene/AutoMovieRenderSurfaceGraphic.ts) | `hide`, `legibility` |
| [scene/AutoMovieRenderThreeKind.ts](../../packages/render/src/scene/AutoMovieRenderThreeKind.ts) | `isBatchedMesh`, `isLineSegments2`, `isSprite`, `isBone`, `isLight`, `isDirectionalLight`, `isPointLight`, `isSpotLight`, `isRectAreaLight`, `isCamera`, `isPerspectiveCamera`, `isMeshPhongMaterial`, `isMeshDepthMaterial`, `isMeshDistanceMaterial`, `isMeshNormalMaterial`, `isMeshToonMaterial`, `isShaderMaterial`, `isRawShaderMaterial`, `isBufferAttribute`, `isInterleavedBufferAttribute`, `isVector4`, `isWebGLCubeRenderTarget`, `isWebGLRenderTarget`, `isFloat32Array`, `isUint16Array`, `isDrawn`, `isColor`, `isDataTexture`, `isDataArrayTexture`, `isData3DTexture`, `isFramebufferTexture`, `isDepthTexture`, `isCompressedTexture`, `isCompressedArrayTexture` |
| [scene/AutoMovieRenderTransitionDisplays.ts](../../packages/render/src/scene/AutoMovieRenderTransitionDisplays.ts) | `mixStraightAlpha` |
| [scene/AutoMovieRenderViewerCameraDepthPrecision.ts](../../packages/render/src/scene/AutoMovieRenderViewerCameraDepthPrecision.ts) | `evaluate`, `assert` |
| [scene/AutoMovieRenderWearShading.ts](../../packages/render/src/scene/AutoMovieRenderWearShading.ts) | `apply` |
| [screenplay/AutoMovieRenderScreenplay.ts](../../packages/render/src/screenplay/AutoMovieRenderScreenplay.ts) | `render` |
| [timing/AutoMovieRenderFrameGrid.ts](../../packages/render/src/timing/AutoMovieRenderFrameGrid.ts) | `last`, `time`, `nearest` |
| [timing/AutoMovieRenderScrub.ts](../../packages/render/src/timing/AutoMovieRenderScrub.ts) | `frameTimes`, `planViewerFrameTimes` |
| [typography/AutoMovieRenderTypography.ts](../../packages/render/src/typography/AutoMovieRenderTypography.ts) | `decodeFontSources` |

## template

| Source under `packages/template/src` | Members to trace |
| --- | --- |
| [scaffold/AutoMovieTemplateScaffold.ts](../../packages/template/src/scaffold/AutoMovieTemplateScaffold.ts) | `assertProjectName` |

## viewer

| Source under `packages/viewer/src` | Members to trace |
| --- | --- |
| [audio/AutoMovieViewerAudio.ts](../../packages/viewer/src/audio/AutoMovieViewerAudio.ts) | `planPlayback`, `playCues` |
| [display/AutoMovieViewerDisplay.ts](../../packages/viewer/src/display/AutoMovieViewerDisplay.ts) | `createSave`, `createFrameControl`, `publishCompletedFrame`, `redrawCompletedFrame`, `createViewportResize`, `applyCaptureCanvasSize` |
| [inspector/AutoMovieViewerInspector.ts](../../packages/viewer/src/inspector/AutoMovieViewerInspector.ts) | `showFinding`, `buildPathTree`, `createAddressWriter`, `createCanvasHost`, `stopTime`, `formatAddress`, `readAddress`, `formatCommand`, `mountPage`, `mountScene` |
| [mount/AutoMovieViewer.ts](../../packages/viewer/src/mount/AutoMovieViewer.ts) | `mount`, `release` |
| [transport/AutoMovieViewerTransport.ts](../../packages/viewer/src/transport/AutoMovieViewerTransport.ts) | `readInterval` |
