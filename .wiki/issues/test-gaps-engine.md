# Engine member review

The [test inventory](test-gaps.md) defines the priorities, expected checks and limits for `eb42b712d1`. These 1175 members in 281 files have no qualified unit reference in that scan. Trace the named member through helpers, registries and parameter tables before adding a case. Record an existing assertion or add a discriminating one at the owner.

A suffix gives the first alternate reference found in this order. H points to integration or SDK fixtures, S to an internal test helper and C to a Motion capture case. An unmarked name has no matching alternate reference in those searches. A reference alone says nothing about execution or the assertion.

| Area | Members | Unit references | Direct unit calls | Host references | Capture references |
| --- | ---: | ---: | ---: | ---: | ---: |
| engine | 2448 | 1273 | 1254 | 5 | 44 |

## engine

| Source under `packages/engine/src` | Members to trace |
| --- | --- |
| [analysis/AutoMovieEngineAnalysis.ts](../../packages/engine/src/analysis/AutoMovieEngineAnalysis.ts) | `analysisSettingsTargets`, `analysisTargetMet`, `resolveDaylightRequest`, `resolveEnvelopeRequest`, `validateAnalysisRunContents`, `validateSolidPlanes`, `warnAnalysisTargetKeys` |
| [architecture/AutoMovieEngineArchitecture.ts](../../packages/engine/src/architecture/AutoMovieEngineArchitecture.ts) | `patternFindings`, `patternPolygonArea`, `canonicalPatternPolygon`, `clipPatternPolygon`, `validateMaterialSubstance`, `validateBuiltBoundaries`, `validateBuiltBuildings`, `validateBuiltCarriageService`, `validateBuiltConnectorLandings`, `validateBuiltConnectorOperation`, `validateBuiltConnectorShape`, `validateBuiltOpeningOperation`, `validateBuiltOpenings`, `validateBuiltPanelFit`, `validateBuiltPopulation`, `validateBuiltSpaces`, `validateBuiltSpaceShell`, `validateBuiltStagedConfigurations`, `validateBuiltTravelMotion`, `validateDesignLineageDerived`, `validateDesignSourceFrame` |
| [architecture/AutoMovieEngineBuiltEnvironment.ts](../../packages/engine/src/architecture/AutoMovieEngineBuiltEnvironment.ts) | `connectorSection`, `connectorStops`, `elementSubtree`, `envelopeFaceCorners`, `prepareEnvironmentContainsPoint`, `environmentPartBoxes`, `environmentSpacesContentBounds`, `environmentWorldMatrices`, `footprintsOverlap`, `placedPartBoxes`, `pointBounds`, `prepareSpaceContainsPoint`, `spaceSubtree` |
| [architecture/AutoMovieEngineBuiltEnvironmentWorkflow.ts](../../packages/engine/src/architecture/AutoMovieEngineBuiltEnvironmentWorkflow.ts) | `environmentOpeningClearance`, `environmentSupportReport`, `requireConnector`, `requireOpening`, `requireSpace`, `resolvePlacementBody` |
| [architecture/AutoMovieEngineBuiltRoute.ts](../../packages/engine/src/architecture/AutoMovieEngineBuiltRoute.ts) | `simplify` |
| [architecture/AutoMovieEngineDesignLineage.ts](../../packages/engine/src/architecture/AutoMovieEngineDesignLineage.ts) | `compareDesignVariants`, `designLineageBuildup`, `designLineageRecord`, `requireDesignVariant`, `requireValidDesignLineage` |
| [architecture/AutoMovieEnginePlanarGeometry.ts](../../packages/engine/src/architecture/AutoMovieEnginePlanarGeometry.ts) | `planarSide`, `pointOnSegment`, `polygonBounds`, `polygonIsSimple`, `polygonShortestEdge`, `polygonsOverlap`, `segmentsCross`, `segmentsTouch` |
| [buildup/AutoMovieEngineBuildup.ts](../../packages/engine/src/buildup/AutoMovieEngineBuildup.ts) | `resolve` |
| [composition/AutoMovieEngineCompositionContact.ts](../../packages/engine/src/composition/AutoMovieEngineCompositionContact.ts) | `prepareMarkSupportWrenchesOutcome` |
| [composition/AutoMovieEngineSchedulePlace.ts](../../packages/engine/src/composition/AutoMovieEngineSchedulePlace.ts) | `prepareIntent`, `prepareAt` |
| [composition/AutoMovieEngineScheduleWalk.ts](../../packages/engine/src/composition/AutoMovieEngineScheduleWalk.ts) | `create`, `instants`, `readAnchor`, `placed`, `anchored`, `track`, `instant`, `leading` |
| [drawing/AutoMovieEngineDrawing.ts](../../packages/engine/src/drawing/AutoMovieEngineDrawing.ts) | `autoMovieDrawingCutEdges`, `autoMovieDrawingElementTriangles`, `autoMovieDrawingExtent`, `autoMovieDrawingIncludedSpaces`, `autoMovieDrawingOpeningMark`, `autoMovieDrawingPartTriangles`, `autoMovieDrawingSilhouetteEdges`, `autoMovieDrawingSpaceBox`, `autoMovieOpeningNominalExtent`, `draftAutoMovieDrawingLines`, `indexAutoMovieDrawingDesign`, `roundAutoMovieDrawingVector`, `sectionAutoMovieDrawingSpaces`, `transformAutoMovieDrawingTriangles` |
| [effectRuntime/AutoMovieEngineEffect.ts](../../packages/engine/src/effectRuntime/AutoMovieEngineEffect.ts) | `admitEffectTransport` |
| [film/AutoMovieEngineBeat.ts](../../packages/engine/src/film/AutoMovieEngineBeat.ts) | `placeTransformedPoint` |
| [film/AutoMovieEngineCameraClearance.ts](../../packages/engine/src/film/AutoMovieEngineCameraClearance.ts) | `autoMovieSectionPlaneDistance`, `autoMovieSectionPlanesKeepPoint` |
| [film/AutoMovieEngineEditorial.ts](../../packages/engine/src/film/AutoMovieEngineEditorial.ts) | `prepareSequenceEventTimeline` |
| [film/AutoMovieEngineFlame.ts](../../packages/engine/src/film/AutoMovieEngineFlame.ts) | `admitPerformShotFlames` |
| [film/AutoMovieEngineFrameClock.ts](../../packages/engine/src/film/AutoMovieEngineFrameClock.ts) | `isRatio`, `ticksPerFrame`, `boundary` |
| [film/AutoMovieEngineFraming.ts](../../packages/engine/src/film/AutoMovieEngineFraming.ts) | `prepareFormationSubjectBox` |
| [film/AutoMovieEnginePlayback.ts](../../packages/engine/src/film/AutoMovieEnginePlayback.ts) | `playbackEntryAt`, `playbackEntryTime` |
| [film/AutoMovieEnginePractical.ts](../../packages/engine/src/film/AutoMovieEnginePractical.ts) | `samplePracticalSurfaceTrackMaterial` |
| [film/AutoMovieEngineProduction.ts](../../packages/engine/src/film/AutoMovieEngineProduction.ts) | `equalProductionFrameRates`, `productionFrameIntervalToGridTicks` |
| [film/AutoMovieEngineProp.ts](../../packages/engine/src/film/AutoMovieEngineProp.ts) | `propSupportGap` (S), `preparePropSupportGap` |
| [film/AutoMovieEngineShot.ts](../../packages/engine/src/film/AutoMovieEngineShot.ts) | `prepareStagedTargetPoint` |
| [film/AutoMovieEngineStaging.ts](../../packages/engine/src/film/AutoMovieEngineStaging.ts) | `lightTypeOf`, `setPieceMatrix`, `setPieceScale`, `setPieceTransform`, `validateCameraDepthPrecision`, `validateFogPlacement` |
| [fluid/AutoMovieEngineFluid.ts](../../packages/engine/src/fluid/AutoMovieEngineFluid.ts) | `prepareLowerWaterFeature` |
| [geometry/AutoMovieEngineAxisDirection.ts](../../packages/engine/src/geometry/AutoMovieEngineAxisDirection.ts) | `project`, `unit`, `reflect` |
| [geometry/AutoMovieEngineBernsteinGrid64.ts](../../packages/engine/src/geometry/AutoMovieEngineBernsteinGrid64.ts) | `hermite`, `gridValue`, `gridTangent` |
| [geometry/AutoMovieEngineBernsteinRational64.ts](../../packages/engine/src/geometry/AutoMovieEngineBernsteinRational64.ts) | `thirdsR`, `evaluateR`, `evaluateS`, `positiveScalar` |
| [geometry/AutoMovieEngineBernsteinSubdivision64.ts](../../packages/engine/src/geometry/AutoMovieEngineBernsteinSubdivision64.ts) | `split` (S), `splitS`, `restrict`, `restrictS`, `thirds`, `thirdsS` |
| [geometry/AutoMovieEngineBroadPhase.ts](../../packages/engine/src/geometry/AutoMovieEngineBroadPhase.ts) | `prepareSweep` |
| [geometry/AutoMovieEngineCanonicalBoundary64.ts](../../packages/engine/src/geometry/AutoMovieEngineCanonicalBoundary64.ts) | `phase`, `local`, `compare`, `inverse`, `partition` |
| [geometry/AutoMovieEngineConicArc.ts](../../packages/engine/src/geometry/AutoMovieEngineConicArc.ts) | `parameter`, `guide`, `radius`, `polar`, `speed`, `point`, `value` |
| [geometry/AutoMovieEngineConicArcField.ts](../../packages/engine/src/geometry/AutoMovieEngineConicArcField.ts) | `weight` (S), `curvature`, `norm`, `velocity`, `evaluate` (S), `point`, `orient`, `finish`, `read` |
| [geometry/AutoMovieEngineConicFieldJet.ts](../../packages/engine/src/geometry/AutoMovieEngineConicFieldJet.ts) | `fromStation` |
| [geometry/AutoMovieEngineConicHermite.ts](../../packages/engine/src/geometry/AutoMovieEngineConicHermite.ts) | `prepare`, `jet`, `locate` (S), `point`, `value` |
| [geometry/AutoMovieEngineConicHermiteField.ts](../../packages/engine/src/geometry/AutoMovieEngineConicHermiteField.ts) | `logSum`, `direction`, `read` (S), `ray` |
| [geometry/AutoMovieEngineConicPreparation.ts](../../packages/engine/src/geometry/AutoMovieEngineConicPreparation.ts) | `source`, `end` |
| [geometry/AutoMovieEngineConstruction.ts](../../packages/engine/src/geometry/AutoMovieEngineConstruction.ts) | `constructionBoundary`, `constructionBridgeRealize`, `constructionContinuationRealize`, `constructionKnownPort`, `constructionNativeProfile`, `constructionPortAddress`, `constructionPortRealize`, `constructionProfileRealize`, `constructionProfileSkin`, `constructionProfileSurface`, `constructionSplitRealize`, `loftViewWorldJet`, `loftWorldJet`, `solidTraceTrial`, `viewHermiteDerivativeRange`, `viewLoftInputs`, `domainSolidMesh`, `fairSolidMesh`, `gridSolidMesh`, `incircleSolidChart`, `insertSolidMeshPoints`, `legalizeSolidMesh`, `openSolidMesh`, `orientSolidChart`, `probeSolidMesh`, `rollViewAxis`, `rootsViewPolynomial`, `rootsViewSinPolynomial`, `witnessSolidChartTriangle` |
| [geometry/AutoMovieEngineConstructionComposedEnd.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionComposedEnd.ts) | `section` |
| [geometry/AutoMovieEngineConstructionContinuation.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionContinuation.ts) | `sign` (S), `apply` (S) |
| [geometry/AutoMovieEngineConstructionPortBand.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionPortBand.ts) | `create`, `carried`, `extendKeptSide` |
| [geometry/AutoMovieEngineConstructionPortCurve.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionPortCurve.ts) | `chart`, `curve`, `correspondence` |
| [geometry/AutoMovieEngineConstructionPortField.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionPortField.ts) | `periodic`, `constant` |
| [geometry/AutoMovieEngineConstructionProfileBody.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionProfileBody.ts) | `append` |
| [geometry/AutoMovieEngineConstructionProfilePhase.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionProfilePhase.ts) | `create` |
| [geometry/AutoMovieEngineConstructionProfileTopology.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionProfileTopology.ts) | `admit`, `period` |
| [geometry/AutoMovieEngineConstructionRing.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionRing.ts) | `create` (S) |
| [geometry/AutoMovieEngineConstructionSeedTrace.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSeedTrace.ts) | `emit` |
| [geometry/AutoMovieEngineConstructionSharedLoop.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSharedLoop.ts) | `create` |
| [geometry/AutoMovieEngineConstructionSkin.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSkin.ts) | `close`, `mesh` |
| [geometry/AutoMovieEngineConstructionSkinCut.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSkinCut.ts) | `create` |
| [geometry/AutoMovieEngineConstructionSplitBand.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSplitBand.ts) | `railAt`, `create`, `fan`, `profiled`, `weight`, `largest` |
| [geometry/AutoMovieEngineConstructionSplitBandTrace.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSplitBandTrace.ts) | `emit`, `targets` |
| [geometry/AutoMovieEngineConstructionSplitCompose.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSplitCompose.ts) | `basis`, `plane`, `cut`, `derive` |
| [geometry/AutoMovieEngineConstructionSplitEdge.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSplitEdge.ts) | `carried`, `carrySurface` |
| [geometry/AutoMovieEngineConstructionSplitSeam.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionSplitSeam.ts) | `straight` |
| [geometry/AutoMovieEngineConstructionState.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionState.ts) | `snap`, `restore` |
| [geometry/AutoMovieEngineConstructionViews.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionViews.ts) | `part`, `frame`, `parameter`, `point`, `vector` |
| [geometry/AutoMovieEngineConstructionWidths.ts](../../packages/engine/src/geometry/AutoMovieEngineConstructionWidths.ts) | `traced` |
| [geometry/AutoMovieEngineContourLoftCurves64.ts](../../packages/engine/src/geometry/AutoMovieEngineContourLoftCurves64.ts) | `curve`, `at`, `sample`, `centroid`, `controls` (S), `partition` (S), `hasArea`, `tessellate`, `exterior` |
| [geometry/AutoMovieEngineContourSlit64.ts](../../packages/engine/src/geometry/AutoMovieEngineContourSlit64.ts) | `join`, `closest` |
| [geometry/AutoMovieEngineConvexSupportLoft.ts](../../packages/engine/src/geometry/AutoMovieEngineConvexSupportLoft.ts) | `isValidControls`, `realize` |
| [geometry/AutoMovieEngineCubicOval64.ts](../../packages/engine/src/geometry/AutoMovieEngineCubicOval64.ts) | `perimeter`, `otherDiameter`, `perimeterBySimpson`, `axesBySimpson`, `otherDiameterBySimpson` |
| [geometry/AutoMovieEngineCurve.ts](../../packages/engine/src/geometry/AutoMovieEngineCurve.ts) | `admitContourEvents64`, `admitContourIntervals64`, `bicubicAtlasPlan64`, `bicubicAtlasRegistry64`, `bicubicAtlasVertex64`, `compileNormalizedPhases64`, `computeContourNormals64`, `evaluateHermiteGregory64`, `evaluateImplicitProjection64`, `generateContourLoft64`, `generateSupportCurve64`, `measureContourFace64`, `planContourSlabs64`, `planContourWalks64`, `prepareBicubicAtlasBoundary64`, `prepareContourBoundaries64`, `prepareContourDocument64`, `refineContourInteractions64`, `rootsCubicBernstein64`, `sampleContourRing64`, `splitContourLeaf64` (S), `tessellateContourLoft64` (S), `realizeContourLoft64` (S), `tessellateContourPath64`, `tessellateContourStrip64`, `triangulateParameterCell64` |
| [geometry/AutoMovieEngineCurveLengthQuadrature64.ts](../../packages/engine/src/geometry/AutoMovieEngineCurveLengthQuadrature64.ts) | `measure` |
| [geometry/AutoMovieEngineCurveMath64.ts](../../packages/engine/src/geometry/AutoMovieEngineCurveMath64.ts) | `clone`, `add`, `sub`, `scale`, `mix`, `hermite`, `toHermite`, `cubic`, `derivative`, `split`, `partition`, `slopes`, `fieldSlopes`, `angular`, `spans` |
| [geometry/AutoMovieEngineGeometry.ts](../../packages/engine/src/geometry/AutoMovieEngineGeometry.ts) | `assertDeformedTriangles`, `prepareFeatureEdgeDistance`, `boundTriangleAttachmentContact`, `createMeshRayRefitter`, `createMeshSeparationQuery`, `prepareMeshSeparationQuery`, `createSupportSectionQuery`, `evaluateSupportSection`, `measureProjectionIntervals`, `minimizeMeshClearance`, `measureModelCrossings`, `displaceSurface`, `limitSubdivisionLevel`, `limitSubdivisionRing`, `measureModelContacts`, `refineSubdivisionUvs`, `tessellateSurface` (S) |
| [geometry/AutoMovieEngineHarmonicCurve.ts](../../packages/engine/src/geometry/AutoMovieEngineHarmonicCurve.ts) | `width`, `evaluate`, `project` |
| [geometry/AutoMovieEngineIllinois.ts](../../packages/engine/src/geometry/AutoMovieEngineIllinois.ts) | `root`, `search` |
| [geometry/AutoMovieEngineLocalHermiteField64.ts](../../packages/engine/src/geometry/AutoMovieEngineLocalHermiteField64.ts) | `prepare` |
| [geometry/AutoMovieEngineLoftCapRead.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftCapRead.ts) | `phase`, `jet` |
| [geometry/AutoMovieEngineLoftCapSource.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftCapSource.ts) | `retain`, `bounds`, `at` |
| [geometry/AutoMovieEngineLoftChain.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftChain.ts) | `closed`, `station`, `coefficients`, `derivative`, `lift`, `frame`, `placement`, `axis`, `section`, `center`, `local` |
| [geometry/AutoMovieEngineLoftCoefficientSource.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftCoefficientSource.ts) | `prepare`, `controls`, `weights` |
| [geometry/AutoMovieEngineLoftContract.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftContract.ts) | `stations`, `jet`, `ring`, `splineGap` |
| [geometry/AutoMovieEngineLoftFrame.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftFrame.ts) | `horizontal`, `normal`, `place`, `local`, `interpolate`, `rate` |
| [geometry/AutoMovieEngineLoftFrameSource.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftFrameSource.ts) | `retain`, `validate`, `actual`, `frame` |
| [geometry/AutoMovieEngineLoftJet.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftJet.ts) | `normal` |
| [geometry/AutoMovieEngineLoftParameter.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftParameter.ts) | `centroid` |
| [geometry/AutoMovieEngineLoftPhaseSource.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftPhaseSource.ts) | `jet` |
| [geometry/AutoMovieEngineLoftPoint.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftPoint.ts) | `phaseSampler` |
| [geometry/AutoMovieEngineLoftRelief.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftRelief.ts) | `along`, `bearing` |
| [geometry/AutoMovieEngineLoftReliefCompose.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftReliefCompose.ts) | `point`, `phase`, `jet` |
| [geometry/AutoMovieEngineLoftSection.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftSection.ts) | `present`, `regular` |
| [geometry/AutoMovieEngineLoftSectionBoundary.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftSectionBoundary.ts) | `create`, `read`, `values`, `orient` |
| [geometry/AutoMovieEngineLoftSectionConnect.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftSectionConnect.ts) | `capture` (S), `finish` (S), `active`, `bounds` |
| [geometry/AutoMovieEngineLoftSectionLegacy.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftSectionLegacy.ts) | `prepare`, `phase`, `jet`, `extend` |
| [geometry/AutoMovieEngineLoftSectionNative.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftSectionNative.ts) | `curve`, `phase`, `radial`, `value`, `chain`, `point`, `jet` |
| [geometry/AutoMovieEngineLoftSectionSource.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftSectionSource.ts) | `retain`, `validate`, `regular` |
| [geometry/AutoMovieEngineLoftViewRead.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftViewRead.ts) | `values`, `jets` |
| [geometry/AutoMovieEngineLoftViewSource.ts](../../packages/engine/src/geometry/AutoMovieEngineLoftViewSource.ts) | `create` |
| [geometry/AutoMovieEngineMeshExtract.ts](../../packages/engine/src/geometry/AutoMovieEngineMeshExtract.ts) | `reduceLoop`, `profileCurve`, `hermite` |
| [geometry/AutoMovieEngineMeshPath.ts](../../packages/engine/src/geometry/AutoMovieEngineMeshPath.ts) | `read`, `ascend`, `pieces`, `shoulder` |
| [geometry/AutoMovieEngineMonotone.ts](../../packages/engine/src/geometry/AutoMovieEngineMonotone.ts) | `slope`, `evaluate` |
| [geometry/AutoMovieEngineMotionBound.ts](../../packages/engine/src/geometry/AutoMovieEngineMotionBound.ts) | `bezierSpeed`, `cubicHermiteSpeed`, `quinticHermiteSpeed`, `chainSpeed` |
| [geometry/AutoMovieEngineNativeCoordinate.ts](../../packages/engine/src/geometry/AutoMovieEngineNativeCoordinate.ts) | `locate` |
| [geometry/AutoMovieEnginePchip64.ts](../../packages/engine/src/geometry/AutoMovieEnginePchip64.ts) | `slopes`, `fromSecants`, `fieldSlopes` |
| [geometry/AutoMovieEnginePlanarArea.ts](../../packages/engine/src/geometry/AutoMovieEnginePlanarArea.ts) | `measureTuples` (S) |
| [geometry/AutoMovieEnginePlanarRegion.ts](../../packages/engine/src/geometry/AutoMovieEnginePlanarRegion.ts) | `buildFace`, `extrude`, `extrudeTriangulation` |
| [geometry/AutoMovieEnginePolarSector.ts](../../packages/engine/src/geometry/AutoMovieEnginePolarSector.ts) | `radius`, `fullnessAt`, `point` |
| [geometry/AutoMovieEngineSolidBlend.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidBlend.ts) | `jet`, `basis` |
| [geometry/AutoMovieEngineSolidBlendChain.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidBlendChain.ts) | `of`, `strip` |
| [geometry/AutoMovieEngineSolidBody.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidBody.ts) | `atlas` (S), `draw`, `publish`, `ended` |
| [geometry/AutoMovieEngineSolidBodyMerge.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidBodyMerge.ts) | `atlas`, `merge`, `kept` |
| [geometry/AutoMovieEngineSolidChain.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidChain.ts) | `framed` |
| [geometry/AutoMovieEngineSolidCycle.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidCycle.ts) | `piece`, `divide`, `held`, `copy`, `kept`, `prepare`, `station`, `foot`, `centre`, `shift` |
| [geometry/AutoMovieEngineSolidDiff.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidDiff.ts) | `create` |
| [geometry/AutoMovieEngineSolidDomain.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidDomain.ts) | `contains`, `jet` |
| [geometry/AutoMovieEngineSolidFoot.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidFoot.ts) | `of` |
| [geometry/AutoMovieEngineSolidIntersection.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidIntersection.ts) | `trace` |
| [geometry/AutoMovieEngineSolidIntersectionTrace.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidIntersectionTrace.ts) | `create`, `beyond` |
| [geometry/AutoMovieEngineSolidIntersectionWalk.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidIntersectionWalk.ts) | `create` |
| [geometry/AutoMovieEngineSolidJoin.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidJoin.ts) | `create` |
| [geometry/AutoMovieEngineSolidJoinClamp.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidJoinClamp.ts) | `create` |
| [geometry/AutoMovieEngineSolidMesh.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMesh.ts) | `create`, `face`, `evaluate` |
| [geometry/AutoMovieEngineSolidMeshAuthorities.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMeshAuthorities.ts) | `consumedByCell`, `domainSegments`, `collect` |
| [geometry/AutoMovieEngineSolidMeshConstraints.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMeshConstraints.ts) | `key`, `pairKey`, `midpoint`, `images`, `contains`, `split` |
| [geometry/AutoMovieEngineSolidMeshIncidence.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMeshIncidence.ts) | `walks` |
| [geometry/AutoMovieEngineSolidMeshLoop.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMeshLoop.ts) | `keeps`, `prepare`, `nearest`, `arc`, `aligned` |
| [geometry/AutoMovieEngineSolidMeshPlan.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMeshPlan.ts) | `triangulate` |
| [geometry/AutoMovieEngineSolidMeshTessellate.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMeshTessellate.ts) | `seam`, `close`, `bridge` |
| [geometry/AutoMovieEngineSolidMeshWrite.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidMeshWrite.ts) | `owner`, `vertex`, `emit`, `normal`, `facing`, `outward` |
| [geometry/AutoMovieEngineSolidRail.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidRail.ts) | `at`, `explain` |
| [geometry/AutoMovieEngineSolidRailSolve.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidRailSolve.ts) | `atlas`, `section`, `offset`, `project` |
| [geometry/AutoMovieEngineSolidRibbon.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidRibbon.ts) | `of` |
| [geometry/AutoMovieEngineSolidSharedCurve.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidSharedCurve.ts) | `create` |
| [geometry/AutoMovieEngineSolidSplit.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidSplit.ts) | `splitByPlane` |
| [geometry/AutoMovieEngineSolidTraceLaw.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidTraceLaw.ts) | `arc`, `of` |
| [geometry/AutoMovieEngineSolidTraceSolve.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidTraceSolve.ts) | `solve`, `advance`, `shifted` |
| [geometry/AutoMovieEngineSolidTrim.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidTrim.ts) | `create` |
| [geometry/AutoMovieEngineSolidZip.ts](../../packages/engine/src/geometry/AutoMovieEngineSolidZip.ts) | `band`, `increasing` |
| [geometry/AutoMovieEngineSpline.ts](../../packages/engine/src/geometry/AutoMovieEngineSpline.ts) | `fit`, `evaluate` |
| [geometry/AutoMovieEngineStationHermite.ts](../../packages/engine/src/geometry/AutoMovieEngineStationHermite.ts) | `prepareWeights`, `framed`, `frameEnd` |
| [geometry/AutoMovieEngineSweep.ts](../../packages/engine/src/geometry/AutoMovieEngineSweep.ts) | `checkSweepFeature`, `compileSweepGuide`, `compileSweepProfile`, `planSurfaceRigPatches`, `prepareSurfaceConstruction`, `preserveSweepVolume`, `reachSurfaceCell`, `sampleParameterSweep`, `sampleSweepSection`, `compileSweepFeature`, `fitSubdivisionLimit`, `holdSurfaceGirths`, `integrateSweepVolume`, `interpolateMonotone`, `interpolateSpline`, `loadSweepSpine`, `measureSweepVolume`, `meshSweep`, `momentSweepSections`, `orientSweep`, `parameterizeSweepSection`, `pathSweepTransport`, `poseSweep`, `rigSurfaceBridge`, `rigSurfaceCoons`, `rigSurfaceCurve`, `settleSweepVolume`, `solveSubdivisionLimit`, `stencilSubdivisionLimit` |
| [geometry/AutoMovieEngineSweepRotation.ts](../../packages/engine/src/geometry/AutoMovieEngineSweepRotation.ts) | `multiply`, `normalize`, `conjugate`, `rotate`, `slerp` |
| [geometry/AutoMovieEngineViewAxis.ts](../../packages/engine/src/geometry/AutoMovieEngineViewAxis.ts) | `jointed`, `runs`, `minimal`, `normal` |
| [geometry/AutoMovieEngineViewAxisJet.ts](../../packages/engine/src/geometry/AutoMovieEngineViewAxisJet.ts) | `fixed`, `parameter` |
| [geometry/AutoMovieEngineViewChain.ts](../../packages/engine/src/geometry/AutoMovieEngineViewChain.ts) | `primal`, `read`, `radius`, `jets`, `evaluate` |
| [geometry/AutoMovieEngineViewConic.ts](../../packages/engine/src/geometry/AutoMovieEngineViewConic.ts) | `value`, `point`, `primal`, `samples` |
| [geometry/AutoMovieEngineViewCurves.ts](../../packages/engine/src/geometry/AutoMovieEngineViewCurves.ts) | `create`, `at` |
| [geometry/AutoMovieEngineViewHermite.ts](../../packages/engine/src/geometry/AutoMovieEngineViewHermite.ts) | `create`, `value`, `derivative`, `read`, `critical` |
| [geometry/AutoMovieEngineViewJointedPath.ts](../../packages/engine/src/geometry/AutoMovieEngineViewJointedPath.ts) | `create`, `integrate` |
| [geometry/AutoMovieEngineViewOutline.ts](../../packages/engine/src/geometry/AutoMovieEngineViewOutline.ts) | `criticalStations`, `supportStations`, `distanceStations`, `scale` |
| [geometry/AutoMovieEngineViewOutlineRead.ts](../../packages/engine/src/geometry/AutoMovieEngineViewOutlineRead.ts) | `value` |
| [geometry/AutoMovieEngineViewParallelAxis.ts](../../packages/engine/src/geometry/AutoMovieEngineViewParallelAxis.ts) | `create`, `from`, `source` |
| [geometry/AutoMovieEngineViewParameter.ts](../../packages/engine/src/geometry/AutoMovieEngineViewParameter.ts) | `jetRepresentable` |
| [geometry/AutoMovieEngineViewSection.ts](../../packages/engine/src/geometry/AutoMovieEngineViewSection.ts) | `curvatures`, `measure`, `range`, `solve` |
| [geometry/AutoMovieEngineViewSectionConic.ts](../../packages/engine/src/geometry/AutoMovieEngineViewSectionConic.ts) | `prepare`, `length` |
| [geometry/AutoMovieEngineViewSectionField.ts](../../packages/engine/src/geometry/AutoMovieEngineViewSectionField.ts) | `readRay` |
| [geometry/AutoMovieEngineViewSectionRange.ts](../../packages/engine/src/geometry/AutoMovieEngineViewSectionRange.ts) | `nearby`, `create`, `measure` |
| [geometry/AutoMovieEngineViewSectionReading.ts](../../packages/engine/src/geometry/AutoMovieEngineViewSectionReading.ts) | `validate`, `evaluate` |
| [kinematics/AutoMovieEngineDisplayRows.ts](../../packages/engine/src/kinematics/AutoMovieEngineDisplayRows.ts) | `create`, `instant`, `prepareWrite`, `prepareSample` |
| [kinematics/AutoMovieEngineDistalEndSwivelReadings.ts](../../packages/engine/src/kinematics/AutoMovieEngineDistalEndSwivelReadings.ts) | `prepare` |
| [kinematics/AutoMovieEngineDistalTwistSwivelRange.ts](../../packages/engine/src/kinematics/AutoMovieEngineDistalTwistSwivelRange.ts) | `prepare` |
| [kinematics/AutoMovieEngineHingedArmSwivel.ts](../../packages/engine/src/kinematics/AutoMovieEngineHingedArmSwivel.ts) | `reach`, `prepareNearestAdmissible`, `prepareSoften`, `prepare`, `prepareRead` |
| [kinematics/AutoMovieEngineJacobian.ts](../../packages/engine/src/kinematics/AutoMovieEngineJacobian.ts) | `preparePoint`, `prepareDirection` |
| [kinematics/AutoMovieEngineKinematics.ts](../../packages/engine/src/kinematics/AutoMovieEngineKinematics.ts) | `prepareResolvePoseMap`, `indexPoseJoints`, `aimYawPitch`, `alternateRigJointAngles`, `prepareBoxLeastSwivels`, `clinicalDeviation`, `prepareFitDigitDescent`, `prepareHingedSwivelFeasible`, `prepareResolveAutoMovieBalanceOutcome`, `prepareResolveAutoMovieMomentumRates`, `autoMovieHumanoidDigitSurfaces`, `autoMovieHumanoidSurfaceExtents`, `prepareSolveTwoBoneIK`, `validateJointAxesBasis`, `prepareMarkAutoMovieBalance`, `markAutoMovieRomOvershoot`, `prepareDistalEndSwivelArcs`, `prepareDistalEndSwivelMiss`, `prepareDistalEndSwivelNearest`, `prepareImmobileAxisSwivels`, `prepareHingedArmArticulation`, `prepareResolveAutoMovieBoneRates`, `prepareSolveResolvedRate`, `prepareFlexedRange`, `prepareClampJointToSkeleton`, `prepareClampJointToSkeletonResolved`, `borrowClampJoint`, `clampJointToSkeletonOwnsConstraint`, `prepareScanJointRom`, `prepareJointRomScan`, `prepareRotatedJointRomScan`, `prepareToClinicalAngle`, `prepareToRigAngle`, `prepareSwingConeBlend`, `prepareResolveBoneTarget`, `actionRegion` (S), `prepareResolveAutoMovieHumanoidSurfaceNormal`, `resolveAutoMovieHumanoidSurfaceRayed`, `resolveAutoMovieHumanoidSurfaceTwin`, `resolveAutoMovieHumanoidSurfaceMedian`, `resolveAutoMovieHumanoidSurfaceCentred`, `resolveAutoMovieHumanoidSurfaceMirrored`, `resolveAutoMovieCenterOfMassPendulum` (C), `resolveAutoMovieCenterOfMassFrequency`, `prepareResolveAutoMovieCenterOfMassPoint`, `prepareResolveAutoMovieCenterOfMassExtrapolate` (C), `prepareResolveAutoMovieCenterOfMassMargin` (C), `resolveAutoMovieMomentumPrincipal`, `prepareResolveAutoMovieMomentumParts` |
| [kinematics/AutoMovieEngineKinematicsChains.ts](../../packages/engine/src/kinematics/AutoMovieEngineKinematicsChains.ts) | `curlChainContactResolution`, `prepareTwoBoneChainArticulation` |
| [kinematics/AutoMovieEngineKinematicsJointRotation.ts](../../packages/engine/src/kinematics/AutoMovieEngineKinematicsJointRotation.ts) | `prepareDecomposeJointRotation` (S), `prepareScoreDecomposedJointRotation` |
| [kinematics/AutoMovieEngineRigidCarrierSample.ts](../../packages/engine/src/kinematics/AutoMovieEngineRigidCarrierSample.ts) | `bind`, `adapt`, `holds`, `playback` |
| [kinematics/AutoMovieEngineSkeletonPose.ts](../../packages/engine/src/kinematics/AutoMovieEngineSkeletonPose.ts) | `prepareAdmitPreparedSkeletonPoseSource`, `prepareNeutralChildDirection`, `prepareResolveAttachment` |
| [kinematics/AutoMovieEngineSwingTwistBasis.ts](../../packages/engine/src/kinematics/AutoMovieEngineSwingTwistBasis.ts) | `of`, `fromNormalized`, `prepareAzimuth`, `prepareDirection`, `prepareRay`, `clamp` |
| [kinematics/AutoMovieEngineSwingTwistRange.ts](../../packages/engine/src/kinematics/AutoMovieEngineSwingTwistRange.ts) | `of`, `fromAxes`, `prepare`, `prepareOvershoot`, `prepareProject`, `prepareChart`, `preparePlaced`, `prepareBlend` |
| [kinematics/AutoMovieEngineSwingTwistRegion.ts](../../packages/engine/src/kinematics/AutoMovieEngineSwingTwistRegion.ts) | `prepare` |
| [kinematics/AutoMovieEngineSwivelArcs.ts](../../packages/engine/src/kinematics/AutoMovieEngineSwivelArcs.ts) | `fitted`, `scaled`, `combined`, `above`, `least`, `prepareLowest`, `roots`, `union`, `prepareCovers`, `prepareNearest`, `complement`, `prepareHolding` |
| [kinematics/AutoMovieEngineSwivelJointReadings.ts](../../packages/engine/src/kinematics/AutoMovieEngineSwivelJointReadings.ts) | `prepareCone`, `prepareConeExceeded`, `prepareConeWithin`, `interval`, `prepareBounds`, `rig` |
| [material/AutoMovieEngineMaterial.ts](../../packages/engine/src/material/AutoMovieEngineMaterial.ts) | `wearWeight` |
| [math/AutoMovieEngineEllipticFunctions.ts](../../packages/engine/src/math/AutoMovieEngineEllipticFunctions.ts) | `secondKind` |
| [math/AutoMovieEngineMath.ts](../../packages/engine/src/math/AutoMovieEngineMath.ts) | `addQuadraticProduct`, `admitQuadraticProgram`, `checkedCrossing`, `clampUnitInterval`, `createQuadraticConstraintBasis`, `prepareQuadraticFactor`, `equilibrateQuadraticProgram`, `orderQuadraticMatrix`, `overflowsBinary64`, `polishQuadraticProgram`, `quaternionInterpolationCriticalRatios`, `reduceQrDesign`, `refineQuadraticProgram`, `solveQuadraticStep`, `solveQuadraticWorkingSetStep`, `radians`, `delaunayVolume`, `orientDelaunayTetrahedron`, `prepareDelaunayCircumscribes` |
| [math/AutoMovieEnginePlanarHull.ts](../../packages/engine/src/math/AutoMovieEnginePlanarHull.ts) | `prepareVertices`, `preparePerimeter`, `prepareBoundaryLength` |
| [math/AutoMovieEngineSparseQuadratic.ts](../../packages/engine/src/math/AutoMovieEngineSparseQuadratic.ts) | `prepare` |
| [math/AutoMovieEngineVector3.ts](../../packages/engine/src/math/AutoMovieEngineVector3.ts) | `heading`, `elevation`, `normalizeTuple` |
| [model/AutoMovieEngineModel.ts](../../packages/engine/src/model/AutoMovieEngineModel.ts) | `gaits`, `partMatrices`, `partPoints` |
| [motion/AutoMovieEngineEnvelope.ts](../../packages/engine/src/motion/AutoMovieEngineEnvelope.ts) | `prepareLerp`, `prepareSmooth`, `prepareSmoother`, `prepareOut`, `prepareRamp`, `preparePlateau`, `preparePulse`, `prepareAngle` |
| [motion/AutoMovieEngineMotionAirborneTakeoff.ts](../../packages/engine/src/motion/AutoMovieEngineMotionAirborneTakeoff.ts) | `prepareAngles` |
| [motion/AutoMovieEngineMotionCatenary.ts](../../packages/engine/src/motion/AutoMovieEngineMotionCatenary.ts) | `prepare` |
| [motion/AutoMovieEngineMotionChain.ts](../../packages/engine/src/motion/AutoMovieEngineMotionChain.ts) | `prepareProjectRotation`, `prepareReachAttitude`, `hinges` |
| [motion/AutoMovieEngineMotionClip.ts](../../packages/engine/src/motion/AutoMovieEngineMotionClip.ts) | `prepareGaitLimbFlexion`, `sequenceMotion`, `createActorExtendClip`, `createActorJabClip`, `createDynamicActorExtendClip`, `createDynamicActorJabClip`, `createDynamicActorPoseClip`, `arrangeMotion`, `bindProfileGaits`, `prepareGaitMotion`, `holdMotion`, `reactMotion` |
| [motion/AutoMovieEngineMotionDistalTwist.ts](../../packages/engine/src/motion/AutoMovieEngineMotionDistalTwist.ts) | `prepare` |
| [motion/AutoMovieEngineMotionFoothold.ts](../../packages/engine/src/motion/AutoMovieEngineMotionFoothold.ts) | `find`, `prepareSlide` |
| [motion/AutoMovieEngineMotionFrame.ts](../../packages/engine/src/motion/AutoMovieEngineMotionFrame.ts) | `prepareDifference` |
| [motion/AutoMovieEngineMotionKeyChannels.ts](../../packages/engine/src/motion/AutoMovieEngineMotionKeyChannels.ts) | `prepare` |
| [motion/AutoMovieEngineMotionKinematics.ts](../../packages/engine/src/motion/AutoMovieEngineMotionKinematics.ts) | `prepareSolveContinuedChainFit`, `prepareSeededChainFitLimb`, `seededChainFitOrientationRoot`, `prepareReadHingedChainSeed`, `prepareFitHingedRotationError`, `prepareFitHingedChainCandidate` |
| [motion/AutoMovieEngineMotionLead.ts](../../packages/engine/src/motion/AutoMovieEngineMotionLead.ts) | `prepare` |
| [motion/AutoMovieEngineMotionOrbit.ts](../../packages/engine/src/motion/AutoMovieEngineMotionOrbit.ts) | `prepare`, `prepareElements` |
| [motion/AutoMovieEngineMotionOscillator.ts](../../packages/engine/src/motion/AutoMovieEngineMotionOscillator.ts) | `prepareAdvance`, `settling`, `peak` |
| [motion/AutoMovieEngineMotionPlanting.ts](../../packages/engine/src/motion/AutoMovieEngineMotionPlanting.ts) | `assemblePlantedFeet`, `prepareRekeyPlantedFeet`, `prepareChainConstants`, `prepareChainRigConstants`, `preparePlaceChainPlant`, `prepareSolvePreparedChainPlant`, `prepareResolvePreparedChainEffector` |
| [motion/AutoMovieEngineMotionRetargeting.ts](../../packages/engine/src/motion/AutoMovieEngineMotionRetargeting.ts) | `preparePreserveRetargetContacts`, `validateRetargetContacts` |
| [motion/AutoMovieEngineMotionSail.ts](../../packages/engine/src/motion/AutoMovieEngineMotionSail.ts) | `steady`, `turn`, `plane` |
| [motion/AutoMovieEngineMotionSampling.ts](../../packages/engine/src/motion/AutoMovieEngineMotionSampling.ts) | `prepareQuietMotionNoise`, `prepareSampleJointAngle`, `prepareSampleRoot`, `prepareInertialTransform`, `prepareSmoothMinimum` |
| [motion/AutoMovieEngineMotionSecondary.ts](../../packages/engine/src/motion/AutoMovieEngineMotionSecondary.ts) | `prepareObserved` |
| [motion/AutoMovieEngineMotionTrajectory.ts](../../packages/engine/src/motion/AutoMovieEngineMotionTrajectory.ts) | `timeScaleMotion`, `classifyLocomoteGroundDisplacement` |
| [motion/AutoMovieEngineMotionVehicle.ts](../../packages/engine/src/motion/AutoMovieEngineMotionVehicle.ts) | `prepareSlip` |
| [physics/AutoMovieEngineMotionAudit.ts](../../packages/engine/src/physics/AutoMovieEngineMotionAudit.ts) | `prepareAdmitFrame`, `geometry`, `admitAudit` |
| [physics/AutoMovieEnginePhysicalBalance.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalBalance.ts) | `preparePlanOmega`, `prepareSettle`, `prepareStance`, `prepareSwingPhase`, `prepareAdvance`, `prepareHandoff`, `prepareRamp`, `prepareSteps`, `prepareExcess`, `prepareHeld`, `prepareSwing`, `prepareUntil`, `prepareDiverge`, `prepareNearest`, `prepareReference`, `prepareSense`, `prepareCentroidalTask`, `prepareIcpControllerQp` |
| [physics/AutoMovieEnginePhysicalBipedPressure.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalBipedPressure.ts) | `prepareCompute` |
| [physics/AutoMovieEnginePhysicalDisturbanceBranches.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalDisturbanceBranches.ts) | `push`, `trigger`, `touchdown`, `exit`, `end` |
| [physics/AutoMovieEnginePhysicalDisturbanceFollow.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalDisturbanceFollow.ts) | `follow`, `prepareFollow`, `prepareSupportFollow`, `prepareCrossing`, `prepareReentry`, `prepareSwing`, `prepareSwingAt`, `prepareSpan`, `preparePiece` |
| [physics/AutoMovieEnginePhysicalDisturbanceForm.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalDisturbanceForm.ts) | `outline`, `contact`, `add`, `scaled`, `constant`, `cubic`, `segmented`, `transfer`, `prepareFormAt`, `prepareValue`, `prepareEvaluate`, `prepareParticular`, `prepareCapture`, `prepareCenter`, `decompose`, `prepareShift` |
| [physics/AutoMovieEnginePhysicalDisturbancePlacement.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalDisturbancePlacement.ts) | `prepareReachable`, `preferred`, `preparePlace`, `preparePlan` |
| [physics/AutoMovieEnginePhysicalDisturbanceResponse.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalDisturbanceResponse.ts) | `create`, `withReference`, `prepareSupport`, `planted`, `supportOf`, `merge`, `choose`, `attempt`, `soles`, `preparePair`, `target`, `test` |
| [physics/AutoMovieEnginePhysicalGlitchFilter.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalGlitchFilter.ts) | `advance`, `set`, `ticks` |
| [physics/AutoMovieEnginePhysicalHullFaces.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalHullFaces.ts) | `shift`, `mirrorHull` |
| [physics/AutoMovieEnginePhysicalIcpPlanner.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalIcpPlanner.ts) | `prepareSingleSupport` |
| [physics/AutoMovieEnginePhysicalIcpPlannerCmps.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalIcpPlannerCmps.ts) | `prepareStep` |
| [physics/AutoMovieEnginePhysicalIcpPlannerSegments.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalIcpPlannerSegments.ts) | `initialize`, `prepareCompute` |
| [physics/AutoMovieEnginePhysicalIcpPlannerTools.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalIcpPlannerTools.ts) | `prepareAttach`, `prepareDetach`, `blend`, `interpolate` |
| [physics/AutoMovieEnginePhysicalJointChart.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalJointChart.ts) | `prepareAngles`, `prepareNearest`, `prepareDirections` |
| [physics/AutoMovieEnginePhysicalLegCapacity.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalLegCapacity.ts) | `intersect` |
| [physics/AutoMovieEnginePhysicalOneStepCaptureRegion.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalOneStepCaptureRegion.ts) | `prepareComputeAt`, `prepareRaw`, `prepareRawAt` |
| [physics/AutoMovieEnginePhysicalPlanarPolygon.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalPlanarPolygon.ts) | `prepareWorld`, `centroid`, `prepareVisible`, `prepareProject`, `intersect`, `prepareIntersect`, `scale`, `shrink`, `rows` |
| [physics/AutoMovieEnginePhysicalPlanarPolygonEdges.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalPlanarPolygonEdges.ts) | `prepareCross`, `prepareOuter`, `prepareLineOfSight`, `prepareSegmentDistance`, `prepareBoundary`, `prepareNearestOnSegment` |
| [physics/AutoMovieEnginePhysicalProjectile.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalProjectile.ts) | `firstPlaneContact`, `sphereHit`, `segmentSphere` |
| [physics/AutoMovieEnginePhysicalProp.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalProp.ts) | `roll`, `slide`, `spinDown`, `flutter` |
| [physics/AutoMovieEnginePhysicalPushRecovery.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalPushRecovery.ts) | `singleSupport`, `fall`, `reset`, `swingTimes`, `selectSwingTime` |
| [physics/AutoMovieEnginePhysicalRootBounds.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalRootBounds.ts) | `set` |
| [physics/AutoMovieEnginePhysicalRootDemand.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalRootDemand.ts) | `prepareCompute`, `prepareIntegrate` |
| [physics/AutoMovieEnginePhysicalRootServo.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalRootServo.ts) | `prepareCompute` |
| [physics/AutoMovieEnginePhysicalRootTracking.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalRootTracking.ts) | `prepareTrack` |
| [physics/AutoMovieEnginePhysicalRotationVector.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalRotationVector.ts) | `log`, `derivative`, `velocity` |
| [physics/AutoMovieEnginePhysicalShapeRay.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalShapeRay.ts) | `cast` |
| [physics/AutoMovieEnginePhysicalSimulation.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalSimulation.ts) | `admitBody`, `admit`, `admitTargets`, `prepareCheckReturnPath`, `hasHandoff`, `isActuatorChain`, `inputDigest`, `prepareReadFrame`, `prepareReadScene`, `prepareSampleAuthoredTargets`, `prepareSampleOwnership`, `prepareSeedChainTarget`, `prepareTrackWorld`, `yield`, `admitOutcomes` |
| [physics/AutoMovieEnginePhysicalSpanPose.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalSpanPose.ts) | `readPlayed`, `prepareHand` |
| [physics/AutoMovieEnginePhysicalStanceBalance.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStanceBalance.ts) | `prepareIntegrate` |
| [physics/AutoMovieEnginePhysicalStanceDemand.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStanceDemand.ts) | `prepareDemand` |
| [physics/AutoMovieEnginePhysicalStanceHip.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStanceHip.ts) | `prepareInertia` |
| [physics/AutoMovieEnginePhysicalStanceJointTarget.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStanceJointTarget.ts) | `swing` |
| [physics/AutoMovieEnginePhysicalStancePressure.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStancePressure.ts) | `objective` |
| [physics/AutoMovieEnginePhysicalStanceSeat.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStanceSeat.ts) | `prepareLowPass` |
| [physics/AutoMovieEnginePhysicalStanceSupport.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStanceSupport.ts) | `prepareClip`, `centroid` |
| [physics/AutoMovieEnginePhysicalStanceSwing.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStanceSwing.ts) | `prepareMomentum` |
| [physics/AutoMovieEnginePhysicalStepPlanner.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalStepPlanner.ts) | `plan` |
| [physics/AutoMovieEnginePhysicalSupportSole.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalSupportSole.ts) | `prepareFrame`, `prepareFoot`, `prepareSide` |
| [physics/AutoMovieEnginePhysicalSupportSpanContacts.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalSupportSpanContacts.ts) | `prepareCaptureRegionAt` |
| [physics/AutoMovieEnginePhysicalSupportTracking.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalSupportTracking.ts) | `prepareTrack` |
| [physics/AutoMovieEnginePhysicalTargetInterval.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalTargetInterval.ts) | `plan`, `prepareFraction`, `prepareSample` |
| [physics/AutoMovieEnginePhysicalTracking.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalTracking.ts) | `prepareSample`, `prepareSampleTarget`, `prepareRelease`, `admitReleasePolicy` |
| [physics/AutoMovieEnginePhysicalWorldBalanceTracking.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalWorldBalanceTracking.ts) | `prepareTrack` |
| [physics/AutoMovieEnginePhysicalWorldJointTracking.ts](../../packages/engine/src/physics/AutoMovieEnginePhysicalWorldJointTracking.ts) | `prepareTrack` |
| [physics/AutoMovieEnginePhysics.ts](../../packages/engine/src/physics/AutoMovieEnginePhysics.ts) | `physicalShapePairDistanceWires`, `preparePhysicalShapeSupportingNormal`, `preparePhysicalShapeBoundsLowestFromParent`, `preparePhysicalShapeContactManifold`, `preparePhysicalShapeContactFeature`, `readPhysicalShapeContactManifold`, `physicalShapeGjkCast`, `centerOfMass`, `primitiveCentroid`, `primitiveVolume`, `admitMotionGeometry`, `attachPhysicalProfileHulls`, `physicalModelRestTransforms`, `preparePhysicalJointPoint`, `preparePhysicalJointRelativeRotation`, `copyPhysicalTarget`, `prepareProjectPhysicalJointRotation`, `prepareRebasePhysicalTargets`, `physicalHullFacesErode`, `preparePhysicalHullFacesSegment`, `preparePhysicalHullSegment`, `derivePhysicalModelJoints`, `prepareLimitPhysicalSwingTwist`, `prepareLinearizePhysicalInterval`, `prepareMeasurePhysicalMotionConstraint`, `physicalJointChain`, `physicalJointEffort`, `solvePhysicalTargetStep`, `admitPhysicalContactBindings`, `admitPhysicalSupportPattern`, `prepareCollectPhysicalContacts`, `impulseToRecoilPush`, `physicalContactBindingRows`, `physicalRecoveryLifted`, `preparePhysicalRecoveryLimbSwing`, `physicalRecoveryRequested`, `physicalRecoveryStepRecord`, `physicalRecoverySwing`, `preparePhysicalSupportRootDrop`, `projectPhysicalSupportReach`, `readXpbdManifolds`, `recordPhysicalContact`, `prepareRecordPhysicalContact`, `resolveImpact`, `resolvePhysicalRecoveryStep`, `prepareResolvePhysicalSupportRedundancy`, `prepareRetimePhysicalRecoveryStep`, `prepareSampleContactSurfaceResponse`, `solveDenseActiveSet`, `solveXpbdDualActiveSet`, `prepareSolvePhysicalCompliantContacts`, `admitPhysicalPointBounds`, `prepareInPhysicalFloorBounds`, `preparePhysicalAuthoredCenter`, `prepareTrackPhysicalBalanceTargets`, `prepareTrackPhysicalContactTargets`, `prepareTrackPhysicalRootSupportTargets`, `preparePhysicalRootExternal`, `preparePhysicalRootTransitions` |
| [physics/AutoMovieEngineStepPlanner.ts](../../packages/engine/src/physics/AutoMovieEngineStepPlanner.ts) | `angle` |
| [physics/AutoMovieEngineWind.ts](../../packages/engine/src/physics/AutoMovieEngineWind.ts) | `prepare`, `force`, `sway` |
| [physics/AutoMovieEngineXpbdArticulation.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdArticulation.ts) | `spatialImpulse`, `objectiveRow`, `commit`, `prepareImpulse` |
| [physics/AutoMovieEngineXpbdInertia.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdInertia.ts) | `prepareApply`, `freeze`, `multiply` |
| [physics/AutoMovieEngineXpbdIntegration.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdIntegration.ts) | `preparePredict`, `prepareDerive` |
| [physics/AutoMovieEngineXpbdJoint.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdJoint.ts) | `prepareCap` |
| [physics/AutoMovieEngineXpbdMath.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdMath.ts) | `weight`, `preparePositional`, `apply`, `impulse`, `spin`, `point`, `rotation`, `displace` |
| [physics/AutoMovieEngineXpbdSnapshot.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdSnapshot.ts) | `write`, `read`, `replace`, `revive` |
| [physics/AutoMovieEngineXpbdSupportRows.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdSupportRows.ts) | `prepareCollect`, `prepareLevel`, `independent`, `product`, `complementarity` |
| [physics/AutoMovieEngineXpbdWorld.ts](../../packages/engine/src/physics/AutoMovieEngineXpbdWorld.ts) | `manifolds`, `arm` |
| [populationRuntime/AutoMovieEnginePopulationFormation.ts](../../packages/engine/src/populationRuntime/AutoMovieEnginePopulationFormation.ts) | `prepareComposeFormationHeroTransform`, `prepareFormationCadenceSegments`, `formationGroundRelief`, `prepareFormationSlotPosition`, `prepareRotateFormationLocalOffset`, `prepareTransformFormationBounds`, `prepareTransformFormationPoint`, `prepareTransformFormationPoints`, `prepareSampleFormationSlotMotions`, `selectFormationLod` |
| [populationRuntime/AutoMovieEnginePopulationRuntime.ts](../../packages/engine/src/populationRuntime/AutoMovieEnginePopulationRuntime.ts) | `compiledLodModelDigest`, `createCompiledSlotSummary`, `prepareSelectInstancePrototype`, `summarizeCompiledSlotRange`, `autoMovieInstanceAddress`, `autoMovieInstanceAddressSlot`, `compiledPopulationRepresentation` |
| [render/AutoMovieEngineCaptureRecord.ts](../../packages/engine/src/render/AutoMovieEngineCaptureRecord.ts) | `isFileName`, `ownedFiles`, `picks`, `retainedFrames`, `worldRoot` |
| [render/AutoMovieEngineFilmResponse.ts](../../packages/engine/src/render/AutoMovieEngineFilmResponse.ts) | `autoMovieFilmResponseMatrix` |
| [render/AutoMovieEngineFilmShading.ts](../../packages/engine/src/render/AutoMovieEngineFilmShading.ts) | `autoMovieIrradianceGrid`, `autoMovieIrradianceOf`, `autoMovieSliceVisibility`, `autoMovieSphericalBasis`, `projectAutoMovieIrradianceProbe`, `sampleAutoMovieIrradianceVolume` |
| [render/AutoMovieEnginePicture.ts](../../packages/engine/src/render/AutoMovieEnginePicture.ts) | `isRawSha256`, `encodeAutoMoviePng`, `utf8Bytes` |
| [render/AutoMovieEngineRenderMaterial.ts](../../packages/engine/src/render/AutoMovieEngineRenderMaterial.ts) | `resolveMaterial`, `requiredTexturePurposes` |
| [render/AutoMovieEngineRenderMeasure.ts](../../packages/engine/src/render/AutoMovieEngineRenderMeasure.ts) | `measure`, `measureAutoMovieRenderInventory` (S), `measureRenderPopulation`, `measureAutoMovieRenderFeeds`, `measureAutoMovieRenderFilmStage` |
| [render/AutoMovieEngineRenderSemanticMask.ts](../../packages/engine/src/render/AutoMovieEngineRenderSemanticMask.ts) | `autoMovieSemanticMaskNodeIndex`, `canonicalAutoMovieSemanticMaskPayload`, `digestAutoMovieSemanticMask`, `resolveAutoMovieSemanticMask` |
| [render/AutoMovieEngineRenderShadow.ts](../../packages/engine/src/render/AutoMovieEngineRenderShadow.ts) | `resolveAutoMovieShadowProfile` |
| [render/AutoMovieEngineRenderSubject.ts](../../packages/engine/src/render/AutoMovieEngineRenderSubject.ts) | `autoMovieRenderSubjectOfCompiledShot`, `autoMovieRenderSubjectOfShot` |
| [render/AutoMovieEngineRenderTarget.ts](../../packages/engine/src/render/AutoMovieEngineRenderTarget.ts) | `autoMovieRenderHash32`, `autoMovieRenderTargetAssets`, `autoMovieRenderTargetSummary`, `compareAutoMovieRenderIds`, `compareAutoMovieRenderTarget`, `evaluateAutoMovieRenderBudget` (S), `sealAutoMovieRenderTarget` (S) |
| [render/AutoMovieEngineRenderTexture.ts](../../packages/engine/src/render/AutoMovieEngineRenderTexture.ts) | `autoMovieRenderTextureDigest`, `autoMovieSurfaceFeedWidth`, `autoMovieTextureBindingStateKey`, `autoMovieTextureFormatBytes`, `measureAutoMovieRenderTextureTarget`, `sumAutoMovieRenderTextureAllocations` |
| [resolve/AutoMovieEngineResolve.ts](../../packages/engine/src/resolve/AutoMovieEngineResolve.ts) | `applyIterativeIK`, `applyChannelLimit`, `blendVec`, `channelIsRotation`, `channelKey`, `evaluateDrivenCurve`, `prepareEvaluateDrivenCurve`, `formatLightPointer`, `isLightProperty`, `orderValueDrivers`, `parseLightPointer`, `placementNodePrefix`, `readLocal`, `readWorld`, `validateInfluence` |
| [service/AutoMovieEngineService.ts](../../packages/engine/src/service/AutoMovieEngineService.ts) | `appendServiceCrossings`, `appendServiceInsideSpace`, `appendServiceNetworkNodes`, `appendServiceNetworkSegments`, `appendServiceNetworkSystems`, `portOwners`, `portRecords`, `routeDistanceSquared`, `routeLength` |
| [skinning/AutoMovieEngineSkinning.ts](../../packages/engine/src/skinning/AutoMovieEngineSkinning.ts) | `prepareSkinMesh`, `resolveRollHelperRotation` |
| [soft/AutoMovieEnginePlanting.ts](../../packages/engine/src/soft/AutoMovieEnginePlanting.ts) | `plantingCanopyBounds` |
| [soft/AutoMovieEngineSoftBody.ts](../../packages/engine/src/soft/AutoMovieEngineSoftBody.ts) | `prepareApplySoftBodyFriction`, `prepareGatherSoftBodyCorrections`, `measureDomainPieces`, `prepareSolveSoftBodyCompliantSweep`, `validateSoftCompliance`, `validateSoftIdentity`, `validateSoftInteger`, `validateSoftNumeric`, `validateSoftRestCoincidence`, `validateSoftVector`, `prepareProjectSoftBodyContacts`, `softBodyRestBuffer` |
| [sound/AutoMovieEngineSound.ts](../../packages/engine/src/sound/AutoMovieEngineSound.ts) | `applyInteriorAcousticResponse`, `assertRasterInput`, `dialogueEnvelopeJaw`, `deriveInteriorAcousticResponse`, `deriveSoundPropagation`, `joinDialogueVisemes`, `prepareFilmSoundEvents`, `measureLipSyncLag`, `dialogueFrameLevels`, `soundEventTone`, `soundSpectrogram`, `soundWaveform`, `speechEndFrame`, `sampleDialogueExpression`, `sampleDialogueMouth`, `sampleDialogueVisemeWeights` |
| [space/AutoMovieEngineSpace.ts](../../packages/engine/src/space/AutoMovieEngineSpace.ts) | `groundFunction`, `prepareSurface` |
| [space/AutoMovieEngineWorld.ts](../../packages/engine/src/space/AutoMovieEngineWorld.ts) | `terrain`, `prepareGroundSurfaceIndex` |
| [subject/AutoMovieEngineSubjects.ts](../../packages/engine/src/subject/AutoMovieEngineSubjects.ts) | `address`, `memberSummary`, `createPartIndex`, `describeBuilding`, `describeInstanceSet`, `describeInstance`, `describeSpace`, `describe`, `describeAll`, `diff`, `foldReviewCoverage`, `resolveReviewUnit` |
| [text/AutoMovieEngineText.ts](../../packages/engine/src/text/AutoMovieEngineText.ts) | `withArticle` |
| [typography/AutoMovieEngineTypography.ts](../../packages/engine/src/typography/AutoMovieEngineTypography.ts) | `prepareTextGeometry`, `regionsOfGlyph`, `validateFontSources` |
| [validation/AutoMovieEngineAffordanceArticulation.ts](../../packages/engine/src/validation/AutoMovieEngineAffordanceArticulation.ts) | `surfaceCarrier`, `leader`, `prepareInputs`, `travel` |
| [validation/AutoMovieEngineAffordanceValidation.ts](../../packages/engine/src/validation/AutoMovieEngineAffordanceValidation.ts) | `validateAffordance`, `prepareAffordanceFollowedTravel`, `prepareAffordanceLeadingTravel` |
| [validation/AutoMovieEngineCollision.ts](../../packages/engine/src/validation/AutoMovieEngineCollision.ts) | `measureSweptCapsuleCollision` |
| [validation/AutoMovieEngineMotionValidation.ts](../../packages/engine/src/validation/AutoMovieEngineMotionValidation.ts) | `clipTrackShapeFaults` |
| [validation/AutoMovieEngineShapeValidation.ts](../../packages/engine/src/validation/AutoMovieEngineShapeValidation.ts) | `validateBody` |
| [validation/AutoMovieEngineValidation.ts](../../packages/engine/src/validation/AutoMovieEngineValidation.ts) | `validateUniqueBy`, `validateUniqueValues` |
