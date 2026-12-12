# Archetypes and Human member review

The [test inventory](test-gaps.md) defines the priorities, expected checks and limits for `eb42b712d1`. These 1698 members in 849 files have no qualified unit reference in that scan. Trace the named member through helpers, registries and parameter tables before adding a case. Record an existing assertion or add a discriminating one at the owner.

A suffix gives the first alternate reference found in this order. H points to integration or SDK fixtures, S to an internal test helper and C to a Motion capture case. An unmarked name has no matching alternate reference in those searches. A reference alone says nothing about execution or the assertion.

| Area | Members | Unit references | Direct unit calls | Host references | Capture references |
| --- | ---: | ---: | ---: | ---: | ---: |
| archetypes | 627 | 152 | 152 | 1 | 21 |
| human | 1233 | 10 | 10 | 1 | 2 |

## archetypes

| Source under `packages/archetypes/src` | Members to trace |
| --- | --- |
| [animals/AutoMovieArchetypeCanineAttention.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeCanineAttention.ts) | `layer` |
| [animals/AutoMovieArchetypeCat.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeCat.ts) | `create` |
| [animals/AutoMovieArchetypeEquine.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquine.ts) | `equid`, `mass` |
| [animals/AutoMovieArchetypeEquineBank.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineBank.ts) | `admit`, `prepareShare`, `preparePitch`, `tail`, `prepareGoal`, `prepareStep` |
| [animals/AutoMovieArchetypeEquineBreathing.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineBreathing.ts) | `layer` |
| [animals/AutoMovieArchetypeEquineCare.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineCare.ts) | `of` |
| [animals/AutoMovieArchetypeEquineComfort.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineComfort.ts) | `after`, `idle` |
| [animals/AutoMovieArchetypeEquineCutting.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineCutting.ts) | `plan` |
| [animals/AutoMovieArchetypeEquineDraft.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineDraft.ts) | `create` |
| [animals/AutoMovieArchetypeEquineDraggedLoad.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineDraggedLoad.ts) | `create`, `lean` |
| [animals/AutoMovieArchetypeEquineEncounter.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineEncounter.ts) | `stage` |
| [animals/AutoMovieArchetypeEquineExpression.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineExpression.ts) | `layer` |
| [animals/AutoMovieArchetypeEquineFall.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineFall.ts) | `after` |
| [animals/AutoMovieArchetypeEquineFoal.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineFoal.ts) | `follow`, `udder`, `suckling`, `foaling` |
| [animals/AutoMovieArchetypeEquineGaitedProfile.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineGaitedProfile.ts) | `shape`, `table` |
| [animals/AutoMovieArchetypeEquineGoniometry.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineGoniometry.ts) | `measure` |
| [animals/AutoMovieArchetypeEquineHobble.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineHobble.ts) | `ride` |
| [animals/AutoMovieArchetypeEquineJointLimits.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineJointLimits.ts) | `lookup`, `compare` |
| [animals/AutoMovieArchetypeEquineLiberty.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineLiberty.ts) | `after`, `rested` |
| [animals/AutoMovieArchetypeEquineLunge.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineLunge.ts) | `ride` |
| [animals/AutoMovieArchetypeEquinePackLoad.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquinePackLoad.ts) | `prepare` |
| [animals/AutoMovieArchetypeEquineScramble.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineScramble.ts) | `admit`, `prepareGoal` |
| [animals/AutoMovieArchetypeEquineSpanishWalk.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineSpanishWalk.ts) | `layer` |
| [animals/AutoMovieArchetypeEquineStance.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineStance.ts) | `after` |
| [animals/AutoMovieArchetypeEquineTeam.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineTeam.ts) | `create` |
| [animals/AutoMovieArchetypeEquineTie.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeEquineTie.ts) | `layer`, `end` |
| [animals/AutoMovieArchetypeFoal.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeFoal.ts) | `create`, `growth`, `profile` |
| [animals/AutoMovieArchetypeGroomingBrush.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeGroomingBrush.ts) | `create` |
| [animals/AutoMovieArchetypeHalter.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeHalter.ts) | `create` |
| [animals/AutoMovieArchetypeLungeWhip.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeLungeWhip.ts) | `create` |
| [animals/AutoMovieArchetypeMule.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeMule.ts) | `profile` |
| [animals/AutoMovieArchetypePony.ts](../../packages/archetypes/src/animals/AutoMovieArchetypePony.ts) | `profile` |
| [animals/AutoMovieArchetypeQuadruped.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadruped.ts) | `create` |
| [animals/AutoMovieArchetypeQuadrupedBody.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedBody.ts) | `rig`, `barrel`, `lay` |
| [animals/AutoMovieArchetypeQuadrupedDatumRide.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedDatumRide.ts) | `ride` |
| [animals/AutoMovieArchetypeQuadrupedEars.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedEars.ts) | `lay`, `prepare` |
| [animals/AutoMovieArchetypeQuadrupedEquipment.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedEquipment.ts) | `lay`, `prepare` |
| [animals/AutoMovieArchetypeQuadrupedFooting.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedFooting.ts) | `prepare` |
| [animals/AutoMovieArchetypeQuadrupedGait.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedGait.ts) | `scale`, `range` |
| [animals/AutoMovieArchetypeQuadrupedHeadAttachment.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedHeadAttachment.ts) | `attach` |
| [animals/AutoMovieArchetypeQuadrupedLameness.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedLameness.ts) | `head`, `pelvis`, `prepare` |
| [animals/AutoMovieArchetypeQuadrupedLateralRest.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedLateralRest.ts) | `plan` |
| [animals/AutoMovieArchetypeQuadrupedLocomotion.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedLocomotion.ts) | `camel`, `deer` |
| [animals/AutoMovieArchetypeQuadrupedMotion.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedMotion.ts) | `prepareSwing`, `prepareNod` |
| [animals/AutoMovieArchetypeQuadrupedRest.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedRest.ts) | `plan` |
| [animals/AutoMovieArchetypeQuadrupedSkeleton.ts](../../packages/archetypes/src/animals/AutoMovieArchetypeQuadrupedSkeleton.ts) | `prepareOf`, `apply` |
| [architecture/AutoMovieArchetypeAppliance.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeAppliance.ts) | `create` |
| [architecture/AutoMovieArchetypeAtm.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeAtm.ts) | `create` |
| [architecture/AutoMovieArchetypeBathtub.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeBathtub.ts) | `create` |
| [architecture/AutoMovieArchetypeBeerTap.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeBeerTap.ts) | `create` |
| [architecture/AutoMovieArchetypeBellFrame.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeBellFrame.ts) | `create` |
| [architecture/AutoMovieArchetypeBoard.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeBoard.ts) | `create` |
| [architecture/AutoMovieArchetypeBollard.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeBollard.ts) | `create` |
| [architecture/AutoMovieArchetypeCellFront.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeCellFront.ts) | `create` |
| [architecture/AutoMovieArchetypeClimbingHold.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeClimbingHold.ts) | `create` |
| [architecture/AutoMovieArchetypeControl.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeControl.ts) | `create` |
| [architecture/AutoMovieArchetypeCrosstie.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeCrosstie.ts) | `create` |
| [architecture/AutoMovieArchetypeCrowdBarrier.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeCrowdBarrier.ts) | `create` |
| [architecture/AutoMovieArchetypeEscalator.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeEscalator.ts) | `create`, `profile`, `station`, `tread`, `ride`, `climb` |
| [architecture/AutoMovieArchetypeFireHydrant.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeFireHydrant.ts) | `create` |
| [architecture/AutoMovieArchetypeGate.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeGate.ts) | `create` |
| [architecture/AutoMovieArchetypeHandhold.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeHandhold.ts) | `create` |
| [architecture/AutoMovieArchetypeHatch.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeHatch.ts) | `create` |
| [architecture/AutoMovieArchetypeJerseyBarrier.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeJerseyBarrier.ts) | `create` |
| [architecture/AutoMovieArchetypeLampPost.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeLampPost.ts) | `create` |
| [architecture/AutoMovieArchetypeLoadingTower.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeLoadingTower.ts) | `create` |
| [architecture/AutoMovieArchetypeMachine.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeMachine.ts) | `create` |
| [architecture/AutoMovieArchetypeMicrowave.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeMicrowave.ts) | `create` |
| [architecture/AutoMovieArchetypeMovingWalkway.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeMovingWalkway.ts) | `create`, `belt`, `ride` |
| [architecture/AutoMovieArchetypeObstacle.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeObstacle.ts) | `create` |
| [architecture/AutoMovieArchetypePayStation.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypePayStation.ts) | `create` |
| [architecture/AutoMovieArchetypeRamp.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeRamp.ts) | `create` |
| [architecture/AutoMovieArchetypeRange.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeRange.ts) | `create` |
| [architecture/AutoMovieArchetypeRefrigerator.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeRefrigerator.ts) | `create` |
| [architecture/AutoMovieArchetypeRopeStanchions.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeRopeStanchions.ts) | `create` |
| [architecture/AutoMovieArchetypeRoundabout.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeRoundabout.ts) | `create`, `disc` |
| [architecture/AutoMovieArchetypeRoundaboutRide.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeRoundaboutRide.ts) | `ride` |
| [architecture/AutoMovieArchetypeSaloonDoor.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeSaloonDoor.ts) | `create` |
| [architecture/AutoMovieArchetypeSandbag.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeSandbag.ts) | `create` |
| [architecture/AutoMovieArchetypeSanitary.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeSanitary.ts) | `create` |
| [architecture/AutoMovieArchetypeSeesaw.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeSeesaw.ts) | `beam`, `ride` |
| [architecture/AutoMovieArchetypeShower.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeShower.ts) | `create` |
| [architecture/AutoMovieArchetypeSignPost.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeSignPost.ts) | `create` |
| [architecture/AutoMovieArchetypeStairs.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeStairs.ts) | `create` |
| [architecture/AutoMovieArchetypeStreetFixture.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeStreetFixture.ts) | `create` |
| [architecture/AutoMovieArchetypeSwing.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeSwing.ts) | `ride` |
| [architecture/AutoMovieArchetypeSwitch.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeSwitch.ts) | `create` |
| [architecture/AutoMovieArchetypeTap.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeTap.ts) | `create` |
| [architecture/AutoMovieArchetypeToilet.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeToilet.ts) | `create` |
| [architecture/AutoMovieArchetypeTrafficCone.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeTrafficCone.ts) | `create` |
| [architecture/AutoMovieArchetypeValve.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeValve.ts) | `create` |
| [architecture/AutoMovieArchetypeVendingMachine.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeVendingMachine.ts) | `create` |
| [architecture/AutoMovieArchetypeWall.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeWall.ts) | `create` |
| [architecture/AutoMovieArchetypeWashbasin.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeWashbasin.ts) | `create` |
| [architecture/AutoMovieArchetypeWindow.ts](../../packages/archetypes/src/architecture/AutoMovieArchetypeWindow.ts) | `create` |
| [core/AutoMovieArchetype.ts](../../packages/archetypes/src/core/AutoMovieArchetype.ts) | `projection`, `#usesDefaultArticulation` |
| [core/AutoMovieArchetypeArticulation.ts](../../packages/archetypes/src/core/AutoMovieArchetypeArticulation.ts) | `motion`, `pose`, `preparePose`, `travels` |
| [core/AutoMovieArchetypeFracture.ts](../../packages/archetypes/src/core/AutoMovieArchetypeFracture.ts) | `split` |
| [core/AutoMovieArchetypeFrame.ts](../../packages/archetypes/src/core/AutoMovieArchetypeFrame.ts) | `copy`, `turn`, `prepareTurn` |
| [core/AutoMovieArchetypeFriction.ts](../../packages/archetypes/src/core/AutoMovieArchetypeFriction.ts) | `undeclared`, `value` |
| [core/AutoMovieArchetypeManoeuvre.ts](../../packages/archetypes/src/core/AutoMovieArchetypeManoeuvre.ts) | `arc`, `wheel`, `station`, `follow`, `facing` |
| [core/AutoMovieArchetypeMarks.ts](../../packages/archetypes/src/core/AutoMovieArchetypeMarks.ts) | `of` |
| [core/AutoMovieArchetypeMass.ts](../../packages/archetypes/src/core/AutoMovieArchetypeMass.ts) | `of`, `parts`, `combine`, `visualOnly`, `about` |
| [core/AutoMovieArchetypeMaterial.ts](../../packages/archetypes/src/core/AutoMovieArchetypeMaterial.ts) | `admit`, `restitution`, `friction` |
| [core/AutoMovieArchetypeOval.ts](../../packages/archetypes/src/core/AutoMovieArchetypeOval.ts) | `lapped`, `length`, `point`, `rail`, `lane` |
| [core/AutoMovieArchetypePassage.ts](../../packages/archetypes/src/core/AutoMovieArchetypePassage.ts) | `envelope`, `conflicts`, `obstacle`, `admit` |
| [core/AutoMovieArchetypeRestitution.ts](../../packages/archetypes/src/core/AutoMovieArchetypeRestitution.ts) | `measurement` |
| [core/AutoMovieArchetypeRide.ts](../../packages/archetypes/src/core/AutoMovieArchetypeRide.ts) | `articulated`, `towed` |
| [core/AutoMovieArchetypeSea.ts](../../packages/archetypes/src/core/AutoMovieArchetypeSea.ts) | `of`, `surface`, `motion`, `floated`, `float` |
| [core/AutoMovieArchetypeSite.ts](../../packages/archetypes/src/core/AutoMovieArchetypeSite.ts) | `at` |
| [core/AutoMovieArchetypeSpan.ts](../../packages/archetypes/src/core/AutoMovieArchetypeSpan.ts) | `locate`, `state`, `lay`, `pose`, `preparePose` |
| [core/AutoMovieArchetypeTrajectory.ts](../../packages/archetypes/src/core/AutoMovieArchetypeTrajectory.ts) | `lean`, `banked`, `admitLean`, `admitRadius`, `admitSteering` |
| [core/AutoMovieArchetypeUnits.ts](../../packages/archetypes/src/core/AutoMovieArchetypeUnits.ts) | `tyre` |
| [environments/AutoMovieArchetypeEnvironment.ts](../../packages/archetypes/src/environments/AutoMovieArchetypeEnvironment.ts) | `lift`, `passage`, `model` |
| [environments/AutoMovieArchetypeEnvironmentFurnishing.ts](../../packages/archetypes/src/environments/AutoMovieArchetypeEnvironmentFurnishing.ts) | `officeKit`, `bedroomKit`, `gymKit`, `kitchenKit`, `livingRoomKit` |
| [environments/AutoMovieArchetypeEnvironmentRide.ts](../../packages/archetypes/src/environments/AutoMovieArchetypeEnvironmentRide.ts) | `coasterCar`, `trackedPath`, `trackedRide` |
| [furniture/AutoMovieArchetypeBarrel.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeBarrel.ts) | `create` |
| [furniture/AutoMovieArchetypeBookcase.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeBookcase.ts) | `create` |
| [furniture/AutoMovieArchetypeBunkBed.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeBunkBed.ts) | `create` |
| [furniture/AutoMovieArchetypeConsole.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeConsole.ts) | `create` |
| [furniture/AutoMovieArchetypeCrib.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeCrib.ts) | `create` |
| [furniture/AutoMovieArchetypeDrawerUnit.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeDrawerUnit.ts) | `create` |
| [furniture/AutoMovieArchetypeGurney.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeGurney.ts) | `create` |
| [furniture/AutoMovieArchetypeHighChair.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeHighChair.ts) | `create` |
| [furniture/AutoMovieArchetypeHingedCabinet.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeHingedCabinet.ts) | `create` |
| [furniture/AutoMovieArchetypeHospitalBed.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeHospitalBed.ts) | `create` |
| [furniture/AutoMovieArchetypeLectern.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeLectern.ts) | `create` |
| [furniture/AutoMovieArchetypeLoad.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeLoad.ts) | `create` |
| [furniture/AutoMovieArchetypeMattress.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeMattress.ts) | `create` |
| [furniture/AutoMovieArchetypePlatformBed.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypePlatformBed.ts) | `create` |
| [furniture/AutoMovieArchetypeSafe.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeSafe.ts) | `create` |
| [furniture/AutoMovieArchetypeShowcase.ts](../../packages/archetypes/src/furniture/AutoMovieArchetypeShowcase.ts) | `create` |
| [gym/AutoMovieArchetypeBalanceBeam.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeBalanceBeam.ts) | `create` |
| [gym/AutoMovieArchetypeBalancePole.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeBalancePole.ts) | `create` |
| [gym/AutoMovieArchetypeBoxingGlove.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeBoxingGlove.ts) | `create` |
| [gym/AutoMovieArchetypeClimbingRope.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeClimbingRope.ts) | `create` |
| [gym/AutoMovieArchetypeExerciseMat.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeExerciseMat.ts) | `create` |
| [gym/AutoMovieArchetypeHeavyBag.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeHeavyBag.ts) | `create` |
| [gym/AutoMovieArchetypeJumpRopeHandle.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeJumpRopeHandle.ts) | `create` |
| [gym/AutoMovieArchetypeKettlebell.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeKettlebell.ts) | `create` |
| [gym/AutoMovieArchetypePlyoBox.ts](../../packages/archetypes/src/gym/AutoMovieArchetypePlyoBox.ts) | `create` |
| [gym/AutoMovieArchetypeRack.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeRack.ts) | `create` |
| [gym/AutoMovieArchetypeRhythmicBall.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeRhythmicBall.ts) | `create` |
| [gym/AutoMovieArchetypeRing.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeRing.ts) | `create` |
| [gym/AutoMovieArchetypeSled.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeSled.ts) | `create` |
| [gym/AutoMovieArchetypeSpringboard.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeSpringboard.ts) | `create` |
| [gym/AutoMovieArchetypeStillRings.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeStillRings.ts) | `create` |
| [gym/AutoMovieArchetypeStilt.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeStilt.ts) | `create` |
| [gym/AutoMovieArchetypeTightrope.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeTightrope.ts) | `create` |
| [gym/AutoMovieArchetypeTrampoline.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeTrampoline.ts) | `create` |
| [gym/AutoMovieArchetypeUnevenBars.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeUnevenBars.ts) | `create` |
| [gym/AutoMovieArchetypeWoodenDummy.ts](../../packages/archetypes/src/gym/AutoMovieArchetypeWoodenDummy.ts) | `create` |
| [music/AutoMovieArchetypeBugle.ts](../../packages/archetypes/src/music/AutoMovieArchetypeBugle.ts) | `create` |
| [music/AutoMovieArchetypeInstrument.ts](../../packages/archetypes/src/music/AutoMovieArchetypeInstrument.ts) | `create`, `createViolinBow` |
| [music/AutoMovieArchetypeMicrophone.ts](../../packages/archetypes/src/music/AutoMovieArchetypeMicrophone.ts) | `create` |
| [music/AutoMovieArchetypeViolin.ts](../../packages/archetypes/src/music/AutoMovieArchetypeViolin.ts) | `create` |
| [nature/AutoMovieArchetypeFireRing.ts](../../packages/archetypes/src/nature/AutoMovieArchetypeFireRing.ts) | `create` |
| [nature/AutoMovieArchetypeTent.ts](../../packages/archetypes/src/nature/AutoMovieArchetypeTent.ts) | `create` |
| [nature/AutoMovieArchetypeTree.ts](../../packages/archetypes/src/nature/AutoMovieArchetypeTree.ts) | `cantilever` |
| [props/AutoMovieArchetypeAshtray.ts](../../packages/archetypes/src/props/AutoMovieArchetypeAshtray.ts) | `create` |
| [props/AutoMovieArchetypeAxillaryCrutch.ts](../../packages/archetypes/src/props/AutoMovieArchetypeAxillaryCrutch.ts) | `create` |
| [props/AutoMovieArchetypeBowl.ts](../../packages/archetypes/src/props/AutoMovieArchetypeBowl.ts) | `create` |
| [props/AutoMovieArchetypeBroom.ts](../../packages/archetypes/src/props/AutoMovieArchetypeBroom.ts) | `create` (C) |
| [props/AutoMovieArchetypeCamera.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCamera.ts) | `create` |
| [props/AutoMovieArchetypeCandle.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCandle.ts) | `create` |
| [props/AutoMovieArchetypeCane.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCane.ts) | `create` |
| [props/AutoMovieArchetypeCareItem.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCareItem.ts) | `create` |
| [props/AutoMovieArchetypeCargoPod.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCargoPod.ts) | `create` |
| [props/AutoMovieArchetypeCarryBasket.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCarryBasket.ts) | `create` |
| [props/AutoMovieArchetypeChessBoard.ts](../../packages/archetypes/src/props/AutoMovieArchetypeChessBoard.ts) | `create` |
| [props/AutoMovieArchetypeChessPiece.ts](../../packages/archetypes/src/props/AutoMovieArchetypeChessPiece.ts) | `create` |
| [props/AutoMovieArchetypeChoppingBlock.ts](../../packages/archetypes/src/props/AutoMovieArchetypeChoppingBlock.ts) | `create` |
| [props/AutoMovieArchetypeChopsticks.ts](../../packages/archetypes/src/props/AutoMovieArchetypeChopsticks.ts) | `create` (C) |
| [props/AutoMovieArchetypeCigarette.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCigarette.ts) | `create` |
| [props/AutoMovieArchetypeCleaning.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCleaning.ts) | `create` (C) |
| [props/AutoMovieArchetypeClipboard.ts](../../packages/archetypes/src/props/AutoMovieArchetypeClipboard.ts) | `create` |
| [props/AutoMovieArchetypeComb.ts](../../packages/archetypes/src/props/AutoMovieArchetypeComb.ts) | `create` |
| [props/AutoMovieArchetypeCraftTool.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCraftTool.ts) | `create` (C) |
| [props/AutoMovieArchetypeCrutch.ts](../../packages/archetypes/src/props/AutoMovieArchetypeCrutch.ts) | `create` |
| [props/AutoMovieArchetypeDevice.ts](../../packages/archetypes/src/props/AutoMovieArchetypeDevice.ts) | `create` |
| [props/AutoMovieArchetypeDiveMask.ts](../../packages/archetypes/src/props/AutoMovieArchetypeDiveMask.ts) | `create` |
| [props/AutoMovieArchetypeEasel.ts](../../packages/archetypes/src/props/AutoMovieArchetypeEasel.ts) | `create` |
| [props/AutoMovieArchetypeFeedingBottle.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFeedingBottle.ts) | `create` |
| [props/AutoMovieArchetypeFingerRing.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFingerRing.ts) | `create` |
| [props/AutoMovieArchetypeFireExtinguisher.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFireExtinguisher.ts) | `create` |
| [props/AutoMovieArchetypeFireTorch.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFireTorch.ts) | `create` |
| [props/AutoMovieArchetypeFishingRod.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFishingRod.ts) | `create` |
| [props/AutoMovieArchetypeFoldingKnife.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFoldingKnife.ts) | `create` |
| [props/AutoMovieArchetypeFood.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFood.ts) | `create` |
| [props/AutoMovieArchetypeFoodPortion.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFoodPortion.ts) | `create` |
| [props/AutoMovieArchetypeForestAxe.ts](../../packages/archetypes/src/props/AutoMovieArchetypeForestAxe.ts) | `create` |
| [props/AutoMovieArchetypeFork.ts](../../packages/archetypes/src/props/AutoMovieArchetypeFork.ts) | `create` (C) |
| [props/AutoMovieArchetypeGamingChip.ts](../../packages/archetypes/src/props/AutoMovieArchetypeGamingChip.ts) | `create` |
| [props/AutoMovieArchetypeHammer.ts](../../packages/archetypes/src/props/AutoMovieArchetypeHammer.ts) | `create` |
| [props/AutoMovieArchetypeHandSaw.ts](../../packages/archetypes/src/props/AutoMovieArchetypeHandSaw.ts) | `create` |
| [props/AutoMovieArchetypeHandcuffs.ts](../../packages/archetypes/src/props/AutoMovieArchetypeHandcuffs.ts) | `create` |
| [props/AutoMovieArchetypeHat.ts](../../packages/archetypes/src/props/AutoMovieArchetypeHat.ts) | `create` |
| [props/AutoMovieArchetypeHoseLine.ts](../../packages/archetypes/src/props/AutoMovieArchetypeHoseLine.ts) | `create` |
| [props/AutoMovieArchetypeInfusionStand.ts](../../packages/archetypes/src/props/AutoMovieArchetypeInfusionStand.ts) | `create` |
| [props/AutoMovieArchetypeLadle.ts](../../packages/archetypes/src/props/AutoMovieArchetypeLadle.ts) | `create` |
| [props/AutoMovieArchetypeLantern.ts](../../packages/archetypes/src/props/AutoMovieArchetypeLantern.ts) | `create` |
| [props/AutoMovieArchetypeLaptop.ts](../../packages/archetypes/src/props/AutoMovieArchetypeLaptop.ts) | `create` |
| [props/AutoMovieArchetypeLighter.ts](../../packages/archetypes/src/props/AutoMovieArchetypeLighter.ts) | `create` |
| [props/AutoMovieArchetypeLipstick.ts](../../packages/archetypes/src/props/AutoMovieArchetypeLipstick.ts) | `create` |
| [props/AutoMovieArchetypeLongCane.ts](../../packages/archetypes/src/props/AutoMovieArchetypeLongCane.ts) | `create` |
| [props/AutoMovieArchetypeLure.ts](../../packages/archetypes/src/props/AutoMovieArchetypeLure.ts) | `create` |
| [props/AutoMovieArchetypeMedal.ts](../../packages/archetypes/src/props/AutoMovieArchetypeMedal.ts) | `create` |
| [props/AutoMovieArchetypeMoldedCrate.ts](../../packages/archetypes/src/props/AutoMovieArchetypeMoldedCrate.ts) | `create` |
| [props/AutoMovieArchetypeMop.ts](../../packages/archetypes/src/props/AutoMovieArchetypeMop.ts) | `create` (C) |
| [props/AutoMovieArchetypeNecklace.ts](../../packages/archetypes/src/props/AutoMovieArchetypeNecklace.ts) | `create` (S), `depth` |
| [props/AutoMovieArchetypePalette.ts](../../packages/archetypes/src/props/AutoMovieArchetypePalette.ts) | `create` |
| [props/AutoMovieArchetypePen.ts](../../packages/archetypes/src/props/AutoMovieArchetypePen.ts) | `create` |
| [props/AutoMovieArchetypePendantLamp.ts](../../packages/archetypes/src/props/AutoMovieArchetypePendantLamp.ts) | `create` |
| [props/AutoMovieArchetypePlankCoffer.ts](../../packages/archetypes/src/props/AutoMovieArchetypePlankCoffer.ts) | `create` |
| [props/AutoMovieArchetypePotteryWheel.ts](../../packages/archetypes/src/props/AutoMovieArchetypePotteryWheel.ts) | `create` |
| [props/AutoMovieArchetypePourVessel.ts](../../packages/archetypes/src/props/AutoMovieArchetypePourVessel.ts) | `create` |
| [props/AutoMovieArchetypeRadio.ts](../../packages/archetypes/src/props/AutoMovieArchetypeRadio.ts) | `create` |
| [props/AutoMovieArchetypeRake.ts](../../packages/archetypes/src/props/AutoMovieArchetypeRake.ts) | `create` |
| [props/AutoMovieArchetypeRemote.ts](../../packages/archetypes/src/props/AutoMovieArchetypeRemote.ts) | `create` |
| [props/AutoMovieArchetypeScenicBasket.ts](../../packages/archetypes/src/props/AutoMovieArchetypeScenicBasket.ts) | `create` |
| [props/AutoMovieArchetypeScenicContainer.ts](../../packages/archetypes/src/props/AutoMovieArchetypeScenicContainer.ts) | `create` |
| [props/AutoMovieArchetypeScenicParadeBanner.ts](../../packages/archetypes/src/props/AutoMovieArchetypeScenicParadeBanner.ts) | `create` |
| [props/AutoMovieArchetypeScenicStandard.ts](../../packages/archetypes/src/props/AutoMovieArchetypeScenicStandard.ts) | `create` |
| [props/AutoMovieArchetypeScissors.ts](../../packages/archetypes/src/props/AutoMovieArchetypeScissors.ts) | `create` (C) |
| [props/AutoMovieArchetypeScrewdriver.ts](../../packages/archetypes/src/props/AutoMovieArchetypeScrewdriver.ts) | `create` |
| [props/AutoMovieArchetypeScubaSet.ts](../../packages/archetypes/src/props/AutoMovieArchetypeScubaSet.ts) | `create` |
| [props/AutoMovieArchetypeShavingRazor.ts](../../packages/archetypes/src/props/AutoMovieArchetypeShavingRazor.ts) | `create` |
| [props/AutoMovieArchetypeShovel.ts](../../packages/archetypes/src/props/AutoMovieArchetypeShovel.ts) | `create` |
| [props/AutoMovieArchetypeSledgehammer.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSledgehammer.ts) | `create` |
| [props/AutoMovieArchetypeSmoking.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSmoking.ts) | `create` |
| [props/AutoMovieArchetypeSnorkel.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSnorkel.ts) | `create` |
| [props/AutoMovieArchetypeSpectacles.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSpectacles.ts) | `create` |
| [props/AutoMovieArchetypeSpinningRod.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSpinningRod.ts) | `create` |
| [props/AutoMovieArchetypeSpoon.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSpoon.ts) | `create` (C) |
| [props/AutoMovieArchetypeSqueezeTube.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSqueezeTube.ts) | `create` |
| [props/AutoMovieArchetypeStageAtlatl.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageAtlatl.ts) | `create` |
| [props/AutoMovieArchetypeStageBladeProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageBladeProp.ts) | `create` |
| [props/AutoMovieArchetypeStageFencingProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageFencingProp.ts) | `create` |
| [props/AutoMovieArchetypeStageFittedCarrier.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageFittedCarrier.ts) | `create`, `REFERENCE` |
| [props/AutoMovieArchetypeStageFootwear.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageFootwear.ts) | `create` (S) |
| [props/AutoMovieArchetypeStageHammerProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageHammerProp.ts) | `create` |
| [props/AutoMovieArchetypeStageLinkedProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageLinkedProp.ts) | `create` |
| [props/AutoMovieArchetypeStageMaceProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageMaceProp.ts) | `create` |
| [props/AutoMovieArchetypeStagePoleBladeProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStagePoleBladeProp.ts) | `create` |
| [props/AutoMovieArchetypeStagePracticeSwordProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStagePracticeSwordProp.ts) | `create` |
| [props/AutoMovieArchetypeStagePrimingWire.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStagePrimingWire.ts) | `create` |
| [props/AutoMovieArchetypeStageShaftProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageShaftProp.ts) | `create` |
| [props/AutoMovieArchetypeStageSling.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageSling.ts) | `create` |
| [props/AutoMovieArchetypeStageSpongeRammer.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageSpongeRammer.ts) | `create` |
| [props/AutoMovieArchetypeStageTrailHandspike.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageTrailHandspike.ts) | `create` |
| [props/AutoMovieArchetypeStageTwoHandedSwordProp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageTwoHandedSwordProp.ts) | `create` |
| [props/AutoMovieArchetypeStageWorm.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStageWorm.ts) | `create` |
| [props/AutoMovieArchetypeStandingLamp.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStandingLamp.ts) | `create` |
| [props/AutoMovieArchetypeStationery.ts](../../packages/archetypes/src/props/AutoMovieArchetypeStationery.ts) | `create` |
| [props/AutoMovieArchetypeSwimFin.ts](../../packages/archetypes/src/props/AutoMovieArchetypeSwimFin.ts) | `create` |
| [props/AutoMovieArchetypeTableKnife.ts](../../packages/archetypes/src/props/AutoMovieArchetypeTableKnife.ts) | `create` (C) |
| [props/AutoMovieArchetypeTablet.ts](../../packages/archetypes/src/props/AutoMovieArchetypeTablet.ts) | `create` |
| [props/AutoMovieArchetypeTableware.ts](../../packages/archetypes/src/props/AutoMovieArchetypeTableware.ts) | `create` |
| [props/AutoMovieArchetypeTissue.ts](../../packages/archetypes/src/props/AutoMovieArchetypeTissue.ts) | `create` |
| [props/AutoMovieArchetypeTool.ts](../../packages/archetypes/src/props/AutoMovieArchetypeTool.ts) | `create` |
| [props/AutoMovieArchetypeToothbrush.ts](../../packages/archetypes/src/props/AutoMovieArchetypeToothbrush.ts) | `create` |
| [props/AutoMovieArchetypeTorch.ts](../../packages/archetypes/src/props/AutoMovieArchetypeTorch.ts) | `create` |
| [props/AutoMovieArchetypeTray.ts](../../packages/archetypes/src/props/AutoMovieArchetypeTray.ts) | `create` (C) |
| [props/AutoMovieArchetypeUmbrella.ts](../../packages/archetypes/src/props/AutoMovieArchetypeUmbrella.ts) | `create` |
| [props/AutoMovieArchetypeUmbrellaRunner.ts](../../packages/archetypes/src/props/AutoMovieArchetypeUmbrellaRunner.ts) | `furl` |
| [props/AutoMovieArchetypeVase.ts](../../packages/archetypes/src/props/AutoMovieArchetypeVase.ts) | `create` |
| [props/AutoMovieArchetypeWalker.ts](../../packages/archetypes/src/props/AutoMovieArchetypeWalker.ts) | `create` |
| [props/AutoMovieArchetypeWatch.ts](../../packages/archetypes/src/props/AutoMovieArchetypeWatch.ts) | `create` |
| [props/AutoMovieArchetypeWearable.ts](../../packages/archetypes/src/props/AutoMovieArchetypeWearable.ts) | `create` |
| [props/AutoMovieArchetypeZipperPouch.ts](../../packages/archetypes/src/props/AutoMovieArchetypeZipperPouch.ts) | `create` |
| [sport/AutoMovieArchetypeBall.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeBall.ts) | `create` |
| [sport/AutoMovieArchetypeBaseballBat.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeBaseballBat.ts) | `create` |
| [sport/AutoMovieArchetypeBowlingLane.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeBowlingLane.ts) | `create` |
| [sport/AutoMovieArchetypeBowlingPin.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeBowlingPin.ts) | `create` |
| [sport/AutoMovieArchetypeCricketBat.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeCricketBat.ts) | `create` |
| [sport/AutoMovieArchetypeCricketWicket.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeCricketWicket.ts) | `create` |
| [sport/AutoMovieArchetypeCue.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeCue.ts) | `create` |
| [sport/AutoMovieArchetypeCueTable.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeCueTable.ts) | `create` |
| [sport/AutoMovieArchetypeDiscus.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeDiscus.ts) | `create` |
| [sport/AutoMovieArchetypeFieldGoal.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeFieldGoal.ts) | `create` |
| [sport/AutoMovieArchetypeFieldHockeyStick.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeFieldHockeyStick.ts) | `create` |
| [sport/AutoMovieArchetypeFootballFlag.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeFootballFlag.ts) | `create` |
| [sport/AutoMovieArchetypeGlove.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeGlove.ts) | `create` |
| [sport/AutoMovieArchetypeGoal.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeGoal.ts) | `create` |
| [sport/AutoMovieArchetypeGolfClub.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeGolfClub.ts) | `create` (C) |
| [sport/AutoMovieArchetypeHammerThrow.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeHammerThrow.ts) | `create` |
| [sport/AutoMovieArchetypeHighJump.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeHighJump.ts) | `create` |
| [sport/AutoMovieArchetypeHurdle.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeHurdle.ts) | `create` |
| [sport/AutoMovieArchetypeIceHockeyStick.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeIceHockeyStick.ts) | `create` |
| [sport/AutoMovieArchetypeIceSkate.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeIceSkate.ts) | `create` |
| [sport/AutoMovieArchetypeJavelin.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeJavelin.ts) | `create` |
| [sport/AutoMovieArchetypeJumpPit.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeJumpPit.ts) | `create` |
| [sport/AutoMovieArchetypeKendoArmour.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeKendoArmour.ts) | `create` |
| [sport/AutoMovieArchetypeLacrosseCrosse.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeLacrosseCrosse.ts) | `create` |
| [sport/AutoMovieArchetypeLandingMat.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeLandingMat.ts) | `create` |
| [sport/AutoMovieArchetypeLariat.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeLariat.ts) | `create`, `standing` |
| [sport/AutoMovieArchetypeOvalBall.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeOvalBall.ts) | `create` |
| [sport/AutoMovieArchetypePadelCourt.ts](../../packages/archetypes/src/sport/AutoMovieArchetypePadelCourt.ts) | `create` |
| [sport/AutoMovieArchetypePoloMallet.ts](../../packages/archetypes/src/sport/AutoMovieArchetypePoloMallet.ts) | `create` |
| [sport/AutoMovieArchetypePoolEdge.ts](../../packages/archetypes/src/sport/AutoMovieArchetypePoolEdge.ts) | `create` |
| [sport/AutoMovieArchetypePoolWater.ts](../../packages/archetypes/src/sport/AutoMovieArchetypePoolWater.ts) | `create` |
| [sport/AutoMovieArchetypePuck.ts](../../packages/archetypes/src/sport/AutoMovieArchetypePuck.ts) | `create` |
| [sport/AutoMovieArchetypePuttingGreen.ts](../../packages/archetypes/src/sport/AutoMovieArchetypePuttingGreen.ts) | `create` |
| [sport/AutoMovieArchetypeRaceRail.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeRaceRail.ts) | `create` |
| [sport/AutoMovieArchetypeRelayBaton.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeRelayBaton.ts) | `create` |
| [sport/AutoMovieArchetypeShot.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeShot.ts) | `create` |
| [sport/AutoMovieArchetypeShuttlecock.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeShuttlecock.ts) | `create` |
| [sport/AutoMovieArchetypeSkateboard.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeSkateboard.ts) | `create` |
| [sport/AutoMovieArchetypeSki.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeSki.ts) | `create` |
| [sport/AutoMovieArchetypeSnowboard.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeSnowboard.ts) | `create` |
| [sport/AutoMovieArchetypeSquashCourt.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeSquashCourt.ts) | `create` |
| [sport/AutoMovieArchetypeStartingBlock.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeStartingBlock.ts) | `create` |
| [sport/AutoMovieArchetypeStartingGate.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeStartingGate.ts) | `create` |
| [sport/AutoMovieArchetypeStick.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeStick.ts) | `create` |
| [sport/AutoMovieArchetypeSurfboard.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeSurfboard.ts) | `create` |
| [sport/AutoMovieArchetypeTableTennisTable.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeTableTennisTable.ts) | `create` |
| [sport/AutoMovieArchetypeTennisNet.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeTennisNet.ts) | `create` |
| [sport/AutoMovieArchetypeThrowingCircle.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeThrowingCircle.ts) | `create` |
| [sport/AutoMovieArchetypeVaultingTable.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeVaultingTable.ts) | `create` |
| [sport/AutoMovieArchetypeVolleyballNet.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeVolleyballNet.ts) | `create` |
| [sport/AutoMovieArchetypeWaterPoloBall.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeWaterPoloBall.ts) | `create` |
| [sport/AutoMovieArchetypeWaterPoloGoal.ts](../../packages/archetypes/src/sport/AutoMovieArchetypeWaterPoloGoal.ts) | `create` |
| [vehicles/AutoMovieArchetypeBoat.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeBoat.ts) | `vehicle`, `rate`, `drive` |
| [vehicles/AutoMovieArchetypeCar.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeCar.ts) | `pedalPlane`, `seatAft`, `ackermann`, `vehicle` |
| [vehicles/AutoMovieArchetypeCarriage.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeCarriage.ts) | `create` |
| [vehicles/AutoMovieArchetypeCart.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeCart.ts) | `lines` |
| [vehicles/AutoMovieArchetypeChariot.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeChariot.ts) | `create` |
| [vehicles/AutoMovieArchetypeDeck.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeDeck.ts) | `create` |
| [vehicles/AutoMovieArchetypeHorseCart.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeHorseCart.ts) | `create` |
| [vehicles/AutoMovieArchetypeLimber.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeLimber.ts) | `create` |
| [vehicles/AutoMovieArchetypeMotorcycle.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeMotorcycle.ts) | `vehicle` |
| [vehicles/AutoMovieArchetypePram.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypePram.ts) | `create` |
| [vehicles/AutoMovieArchetypePullingBoat.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypePullingBoat.ts) | `create` |
| [vehicles/AutoMovieArchetypeRailCarriage.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeRailCarriage.ts) | `create`, `createPlatform` |
| [vehicles/AutoMovieArchetypeRickshaw.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeRickshaw.ts) | `create` |
| [vehicles/AutoMovieArchetypeRowboat.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeRowboat.ts) | `create` |
| [vehicles/AutoMovieArchetypeScenicShip.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeScenicShip.ts) | `create` |
| [vehicles/AutoMovieArchetypeShoppingTrolley.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeShoppingTrolley.ts) | `create` |
| [vehicles/AutoMovieArchetypeSpacecraft.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeSpacecraft.ts) | `create` |
| [vehicles/AutoMovieArchetypeTowedCartDriver.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeTowedCartDriver.ts) | `prepareDriver` |
| [vehicles/AutoMovieArchetypeTransitBus.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeTransitBus.ts) | `create` |
| [vehicles/AutoMovieArchetypeWagon.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeWagon.ts) | `create` |
| [vehicles/AutoMovieArchetypeWheelbarrow.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeWheelbarrow.ts) | `create` |
| [vehicles/AutoMovieArchetypeWheelchair.ts](../../packages/archetypes/src/vehicles/AutoMovieArchetypeWheelchair.ts) | `ranges` |
| [weapons/AutoMovieArchetypeArmour.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeArmour.ts) | `assembleCostumeArmour`, `bone` |
| [weapons/AutoMovieArchetypeBow.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeBow.ts) | `limbs`, `launchSpeed` |
| [weapons/AutoMovieArchetypeCannon.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeCannon.ts) | `launch`, `towing` |
| [weapons/AutoMovieArchetypeCostumeGauntlet.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeCostumeGauntlet.ts) | `create` |
| [weapons/AutoMovieArchetypeCostumeGreave.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeCostumeGreave.ts) | `create` |
| [weapons/AutoMovieArchetypeCostumeHelmet.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeCostumeHelmet.ts) | `create` |
| [weapons/AutoMovieArchetypeCostumeMail.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeCostumeMail.ts) | `create` |
| [weapons/AutoMovieArchetypeCostumeVambrace.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeCostumeVambrace.ts) | `create` |
| [weapons/AutoMovieArchetypeLongGun.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeLongGun.ts) | `create` |
| [weapons/AutoMovieArchetypeMagazine.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeMagazine.ts) | `create` |
| [weapons/AutoMovieArchetypePell.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypePell.ts) | `create` |
| [weapons/AutoMovieArchetypePolearm.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypePolearm.ts) | `create` |
| [weapons/AutoMovieArchetypePracticeBaton.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypePracticeBaton.ts) | `create` |
| [weapons/AutoMovieArchetypeProjectile.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeProjectile.ts) | `create`, `flight` |
| [weapons/AutoMovieArchetypeShield.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeShield.ts) | `create` |
| [weapons/AutoMovieArchetypeSiegeEngine.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeSiegeEngine.ts) | `launch` |
| [weapons/AutoMovieArchetypeStageBallProp.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageBallProp.ts) | `create` |
| [weapons/AutoMovieArchetypeStageBayonet.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageBayonet.ts) | `create`, `REFERENCE` |
| [weapons/AutoMovieArchetypeStageBladeCarrier.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageBladeCarrier.ts) | `create` |
| [weapons/AutoMovieArchetypeStageCartridgeProp.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageCartridgeProp.ts) | `create` |
| [weapons/AutoMovieArchetypeStageCasing.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageCasing.ts) | `create` |
| [weapons/AutoMovieArchetypeStageGrenadeProp.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageGrenadeProp.ts) | `create` |
| [weapons/AutoMovieArchetypeStageHandBowProp.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageHandBowProp.ts) | `create` |
| [weapons/AutoMovieArchetypeStageHolster.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageHolster.ts) | `create` |
| [weapons/AutoMovieArchetypeStageMatchlock.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageMatchlock.ts) | `create` |
| [weapons/AutoMovieArchetypeStagePercussionRifle.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStagePercussionRifle.ts) | `create` |
| [weapons/AutoMovieArchetypeStagePouch.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStagePouch.ts) | `create` |
| [weapons/AutoMovieArchetypeStageQuiver.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageQuiver.ts) | `create` |
| [weapons/AutoMovieArchetypeStageRoundProp.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageRoundProp.ts) | `create` |
| [weapons/AutoMovieArchetypeStageShaftToken.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageShaftToken.ts) | `create` |
| [weapons/AutoMovieArchetypeStageStockBowProp.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageStockBowProp.ts) | `create` |
| [weapons/AutoMovieArchetypeStageStoneProp.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeStageStoneProp.ts) | `create` |
| [weapons/AutoMovieArchetypeWeaponLoop.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeWeaponLoop.ts) | `create` |
| [weapons/AutoMovieArchetypeWeaponRack.ts](../../packages/archetypes/src/weapons/AutoMovieArchetypeWeaponRack.ts) | `create` |

## human

| Source under `packages/human/src` | Members to trace |
| --- | --- |
| [capture/AutoMovieHumanCaptureCurves.ts](../../packages/human/src/capture/AutoMovieHumanCaptureCurves.ts) | `mark` |
| [capture/AutoMovieHumanCaptureFigure.ts](../../packages/human/src/capture/AutoMovieHumanCaptureFigure.ts) | `build` |
| [capture/AutoMovieHumanCaptureProbes.ts](../../packages/human/src/capture/AutoMovieHumanCaptureProbes.ts) | `mark` |
| [capture/AutoMovieHumanCaptureSubject.ts](../../packages/human/src/capture/AutoMovieHumanCaptureSubject.ts) | `resolve` |
| [capture/AutoMovieHumanCaptureSubjects.ts](../../packages/human/src/capture/AutoMovieHumanCaptureSubjects.ts) | `list` |
| [generation/AutoMovieHumanApertureConstruction.ts](../../packages/human/src/generation/AutoMovieHumanApertureConstruction.ts) | `generate` |
| [generation/AutoMovieHumanAperturePocket.ts](../../packages/human/src/generation/AutoMovieHumanAperturePocket.ts) | `loop` |
| [generation/AutoMovieHumanApertureSeam.ts](../../packages/human/src/generation/AutoMovieHumanApertureSeam.ts) | `drawn` |
| [generation/AutoMovieHumanApertureSpan.ts](../../packages/human/src/generation/AutoMovieHumanApertureSpan.ts) | `key`, `of`, `phaseOf` |
| [generation/AutoMovieHumanArmAxis.ts](../../packages/human/src/generation/AutoMovieHumanArmAxis.ts) | `observed`, `walk` |
| [generation/AutoMovieHumanArmBones.ts](../../packages/human/src/generation/AutoMovieHumanArmBones.ts) | `place` |
| [generation/AutoMovieHumanArmBreadth.ts](../../packages/human/src/generation/AutoMovieHumanArmBreadth.ts) | `maximum`, `fit` |
| [generation/AutoMovieHumanArmConstruction.ts](../../packages/human/src/generation/AutoMovieHumanArmConstruction.ts) | `add`, `owns`, `expected`, `bones` |
| [generation/AutoMovieHumanArmCurveSpec.ts](../../packages/human/src/generation/AutoMovieHumanArmCurveSpec.ts) | `apply`, `rotate`, `compose`, `inverse`, `dot`, `cross`, `bezierPoint`, `bezierSpans`, `quinticControls`, `quinticPoint`, `unit` |
| [generation/AutoMovieHumanArmF1Lines.ts](../../packages/human/src/generation/AutoMovieHumanArmF1Lines.ts) | `sleeve` |
| [generation/AutoMovieHumanArmFrame.ts](../../packages/human/src/generation/AutoMovieHumanArmFrame.ts) | `create` |
| [generation/AutoMovieHumanArmGirth.ts](../../packages/human/src/generation/AutoMovieHumanArmGirth.ts) | `prepareKnots` |
| [generation/AutoMovieHumanArmGuides.ts](../../packages/human/src/generation/AutoMovieHumanArmGuides.ts) | `prepareShape` |
| [generation/AutoMovieHumanArmHandControls.ts](../../packages/human/src/generation/AutoMovieHumanArmHandControls.ts) | `create` |
| [generation/AutoMovieHumanArmInterim.ts](../../packages/human/src/generation/AutoMovieHumanArmInterim.ts) | `sites`, `ellipseDepth` |
| [generation/AutoMovieHumanArmJet.ts](../../packages/human/src/generation/AutoMovieHumanArmJet.ts) | `c`, `seed`, `add`, `sub`, `scale`, `mul`, `apply`, `div`, `sqrt`, `sin`, `cos`, `smooth`, `clamp`, `vc`, `vadd`, `vsub`, `vmul`, `cmul`, `vscale`, `dot`, `cross`, `unit`, `value`, `first`, `second` |
| [generation/AutoMovieHumanArmLaw.ts](../../packages/human/src/generation/AutoMovieHumanArmLaw.ts) | `centreOf`, `prepare` |
| [generation/AutoMovieHumanArmLayers.ts](../../packages/human/src/generation/AutoMovieHumanArmLayers.ts) | `of` |
| [generation/AutoMovieHumanArmPieces.ts](../../packages/human/src/generation/AutoMovieHumanArmPieces.ts) | `inputs`, `build` |
| [generation/AutoMovieHumanArmRootArc.ts](../../packages/human/src/generation/AutoMovieHumanArmRootArc.ts) | `create` |
| [generation/AutoMovieHumanArmRootOval.ts](../../packages/human/src/generation/AutoMovieHumanArmRootOval.ts) | `at`, `outline`, `curvature` |
| [generation/AutoMovieHumanArmRows.ts](../../packages/human/src/generation/AutoMovieHumanArmRows.ts) | `row` |
| [generation/AutoMovieHumanArmScye.ts](../../packages/human/src/generation/AutoMovieHumanArmScye.ts) | `of` |
| [generation/AutoMovieHumanArmShoulder.ts](../../packages/human/src/generation/AutoMovieHumanArmShoulder.ts) | `glenohumeral` |
| [generation/AutoMovieHumanArmSources.ts](../../packages/human/src/generation/AutoMovieHumanArmSources.ts) | `names`, `create` |
| [generation/AutoMovieHumanArmTube.ts](../../packages/human/src/generation/AutoMovieHumanArmTube.ts) | `prepare`, `controls` |
| [generation/AutoMovieHumanArmWalk.ts](../../packages/human/src/generation/AutoMovieHumanArmWalk.ts) | `prepare`, `define`, `create` |
| [generation/AutoMovieHumanBackProfile.ts](../../packages/human/src/generation/AutoMovieHumanBackProfile.ts) | `of`, `at` |
| [generation/AutoMovieHumanBendArc.ts](../../packages/human/src/generation/AutoMovieHumanBendArc.ts) | `half` |
| [generation/AutoMovieHumanBodyAnatomy.ts](../../packages/human/src/generation/AutoMovieHumanBodyAnatomy.ts) | `sexOf` (S), `adiposity`, `sexCoordinate` |
| [generation/AutoMovieHumanBodyApertures.ts](../../packages/human/src/generation/AutoMovieHumanBodyApertures.ts) | `prepare`, `detail`, `refine` |
| [generation/AutoMovieHumanBodyBox.ts](../../packages/human/src/generation/AutoMovieHumanBodyBox.ts) | `range`, `of`, `diagnose`, `place` |
| [generation/AutoMovieHumanBodyFat.ts](../../packages/human/src/generation/AutoMovieHumanBodyFat.ts) | `navy` |
| [generation/AutoMovieHumanBodyFrame.ts](../../packages/human/src/generation/AutoMovieHumanBodyFrame.ts) | `skeletalAnkleForward`, `create` |
| [generation/AutoMovieHumanBodyLane.ts](../../packages/human/src/generation/AutoMovieHumanBodyLane.ts) | `create`, `realize`, `define` |
| [generation/AutoMovieHumanBodyLaneInterim.ts](../../packages/human/src/generation/AutoMovieHumanBodyLaneInterim.ts) | `of` |
| [generation/AutoMovieHumanBodyLaw.ts](../../packages/human/src/generation/AutoMovieHumanBodyLaw.ts) | `limbInputs`, `prepareSources`, `prepare`, `define`, `calibrate`, `footDimensions`, `slider`, `headInputs` |
| [generation/AutoMovieHumanBodyPaths.ts](../../packages/human/src/generation/AutoMovieHumanBodyPaths.ts) | `lowerThigh` |
| [generation/AutoMovieHumanBodyPlaces.ts](../../packages/human/src/generation/AutoMovieHumanBodyPlaces.ts) | `cervicale`, `perineum` |
| [generation/AutoMovieHumanBodyPreparation.ts](../../packages/human/src/generation/AutoMovieHumanBodyPreparation.ts) | `prepareSources`, `of`, `complete`, `bodyInput`, `trunkSource`, `original`, `loft`, `trunkInputs` |
| [generation/AutoMovieHumanBodyPublication.ts](../../packages/human/src/generation/AutoMovieHumanBodyPublication.ts) | `of` |
| [generation/AutoMovieHumanBodyRoots.ts](../../packages/human/src/generation/AutoMovieHumanBodyRoots.ts) | `point`, `polygon`, `beyond`, `station`, `prepareStation`, `inside`, `prepareInside`, `join`, `trim`, `zip`, `orient`, `outward` |
| [generation/AutoMovieHumanBodySources.ts](../../packages/human/src/generation/AutoMovieHumanBodySources.ts) | `create` |
| [generation/AutoMovieHumanBodyStrip.ts](../../packages/human/src/generation/AutoMovieHumanBodyStrip.ts) | `controls`, `point`, `across`, `surface` |
| [generation/AutoMovieHumanBodySurface.ts](../../packages/human/src/generation/AutoMovieHumanBodySurface.ts) | `generate` |
| [generation/AutoMovieHumanBodySurfaceContact.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfaceContact.ts) | `contact`, `held` |
| [generation/AutoMovieHumanBodySurfaceLoft.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfaceLoft.ts) | `loft`, `join`, `holeEdge`, `boundaryLoops` |
| [generation/AutoMovieHumanBodySurfaceNormals.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfaceNormals.ts) | `surfaceNormals`, `ringBlend`, `stationJet`, `place` |
| [generation/AutoMovieHumanBodySurfaceOpening.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfaceOpening.ts) | `open` |
| [generation/AutoMovieHumanBodySurfacePhases.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfacePhases.ts) | `ownPhases`, `webPhases`, `inheritedPhases`, `arcVertices` |
| [generation/AutoMovieHumanBodySurfacePoles.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfacePoles.ts) | `pole`, `domeBase`, `domed`, `cells`, `zipped`, `boundary` |
| [generation/AutoMovieHumanBodySurfaceRead.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfaceRead.ts) | `chain`, `interval`, `forward`, `circular`, `endHeight`, `capHeight`, `ringVertices` |
| [generation/AutoMovieHumanBodySurfaceSolids.ts](../../packages/human/src/generation/AutoMovieHumanBodySurfaceSolids.ts) | `names`, `draw` |
| [generation/AutoMovieHumanBodyTree.ts](../../packages/human/src/generation/AutoMovieHumanBodyTree.ts) | `join`, `massFold`, `sources`, `context`, `realize` |
| [generation/AutoMovieHumanBodyWeb.ts](../../packages/human/src/generation/AutoMovieHumanBodyWeb.ts) | `build` |
| [generation/AutoMovieHumanBreastConnection.ts](../../packages/human/src/generation/AutoMovieHumanBreastConnection.ts) | `create` |
| [generation/AutoMovieHumanBreastDome.ts](../../packages/human/src/generation/AutoMovieHumanBreastDome.ts) | `create`, `surface` |
| [generation/AutoMovieHumanBreastFootprint.ts](../../packages/human/src/generation/AutoMovieHumanBreastFootprint.ts) | `create` |
| [generation/AutoMovieHumanBreastFrame.ts](../../packages/human/src/generation/AutoMovieHumanBreastFrame.ts) | `create` |
| [generation/AutoMovieHumanBreastProfile.ts](../../packages/human/src/generation/AutoMovieHumanBreastProfile.ts) | `start` |
| [generation/AutoMovieHumanBreastRelief.ts](../../packages/human/src/generation/AutoMovieHumanBreastRelief.ts) | `create` |
| [generation/AutoMovieHumanChestWall.ts](../../packages/human/src/generation/AutoMovieHumanChestWall.ts) | `box` |
| [generation/AutoMovieHumanConicLoft.ts](../../packages/human/src/generation/AutoMovieHumanConicLoft.ts) | `eased`, `axis`, `reader`, `source`, `phaseCount`, `sampled` |
| [generation/AutoMovieHumanConicPose.ts](../../packages/human/src/generation/AutoMovieHumanConicPose.ts) | `share`, `angles`, `halves`, `path`, `map`, `twist`, `repose` |
| [generation/AutoMovieHumanConicRecentre.ts](../../packages/human/src/generation/AutoMovieHumanConicRecentre.ts) | `shift`, `axis`, `phase` |
| [generation/AutoMovieHumanConicRelief.ts](../../packages/human/src/generation/AutoMovieHumanConicRelief.ts) | `mirrored`, `twin`, `list`, `stored` |
| [generation/AutoMovieHumanConicReliefRecentre.ts](../../packages/human/src/generation/AutoMovieHumanConicReliefRecentre.ts) | `lay`, `convert` |
| [generation/AutoMovieHumanConicSection.ts](../../packages/human/src/generation/AutoMovieHumanConicSection.ts) | `lens`, `inflected`, `featured`, `convert`, `units`, `offsets`, `dependents`, `frame`, `along`, `place`, `unplace`, `neighbours`, `shoulder`, `leastOf`, `clamp`, `meet`, `prepare`, `continuous`, `matchShoulders`, `chain` |
| [generation/AutoMovieHumanConstructionView.ts](../../packages/human/src/generation/AutoMovieHumanConstructionView.ts) | `of`, `point`, `direction`, `length` |
| [generation/AutoMovieHumanDeltoidCap.ts](../../packages/human/src/generation/AutoMovieHumanDeltoidCap.ts) | `at` |
| [generation/AutoMovieHumanDeltoidSpan.ts](../../packages/human/src/generation/AutoMovieHumanDeltoidSpan.ts) | `insertion`, `end`, `piece` |
| [generation/AutoMovieHumanDigitCrease.ts](../../packages/human/src/generation/AutoMovieHumanDigitCrease.ts) | `loci`, `depth` |
| [generation/AutoMovieHumanDigitInterim.ts](../../packages/human/src/generation/AutoMovieHumanDigitInterim.ts) | `finger`, `walk` |
| [generation/AutoMovieHumanDigitJointRelief.ts](../../packages/human/src/generation/AutoMovieHumanDigitJointRelief.ts) | `height`, `slope` |
| [generation/AutoMovieHumanDigitJoints.ts](../../packages/human/src/generation/AutoMovieHumanDigitJoints.ts) | `at` |
| [generation/AutoMovieHumanDigitLine.ts](../../packages/human/src/generation/AutoMovieHumanDigitLine.ts) | `build` |
| [generation/AutoMovieHumanDigitPalmarShare.ts](../../packages/human/src/generation/AutoMovieHumanDigitPalmarShare.ts) | `prepareShare` |
| [generation/AutoMovieHumanDigitProfile.ts](../../packages/human/src/generation/AutoMovieHumanDigitProfile.ts) | `span`, `windows`, `nail`, `of` |
| [generation/AutoMovieHumanDigitRing.ts](../../packages/human/src/generation/AutoMovieHumanDigitRing.ts) | `controls` |
| [generation/AutoMovieHumanDigitSection.ts](../../packages/human/src/generation/AutoMovieHumanDigitSection.ts) | `controls`, `knots`, `girth` |
| [generation/AutoMovieHumanDigitSector.ts](../../packages/human/src/generation/AutoMovieHumanDigitSector.ts) | `of` |
| [generation/AutoMovieHumanDigitSpan.ts](../../packages/human/src/generation/AutoMovieHumanDigitSpan.ts) | `shape` |
| [generation/AutoMovieHumanDigitStations.ts](../../packages/human/src/generation/AutoMovieHumanDigitStations.ts) | `of` |
| [generation/AutoMovieHumanDigitTipCap.ts](../../packages/human/src/generation/AutoMovieHumanDigitTipCap.ts) | `start`, `apex` |
| [generation/AutoMovieHumanDigitWalk.ts](../../packages/human/src/generation/AutoMovieHumanDigitWalk.ts) | `create`, `define` |
| [generation/AutoMovieHumanEarPlace.ts](../../packages/human/src/generation/AutoMovieHumanEarPlace.ts) | `aboveTragion`, `forward`, `concha` |
| [generation/AutoMovieHumanElbowSpan.ts](../../packages/human/src/generation/AutoMovieHumanElbowSpan.ts) | `end`, `piece` |
| [generation/AutoMovieHumanEmptyProbes.ts](../../packages/human/src/generation/AutoMovieHumanEmptyProbes.ts) | `list`, `middle`, `between`, `split`, `reflect` |
| [generation/AutoMovieHumanEventJoinRing.ts](../../packages/human/src/generation/AutoMovieHumanEventJoinRing.ts) | `parentRing`, `nearest` |
| [generation/AutoMovieHumanEventJoinVector.ts](../../packages/human/src/generation/AutoMovieHumanEventJoinVector.ts) | `sub`, `add`, `scale`, `dot`, `cross`, `norm`, `unit` |
| [generation/AutoMovieHumanEyeGlobe.ts](../../packages/human/src/generation/AutoMovieHumanEyeGlobe.ts) | `derive`, `anterior`, `seat` |
| [generation/AutoMovieHumanEyelid.ts](../../packages/human/src/generation/AutoMovieHumanEyelid.ts) | `create`, `seat`, `surface`, `add`, `sub`, `scale`, `dot`, `cross`, `normalize`, `prepareSmoothstep` |
| [generation/AutoMovieHumanEyelidProfile.ts](../../packages/human/src/generation/AutoMovieHumanEyelidProfile.ts) | `prepareProfile` |
| [generation/AutoMovieHumanEyelidSurface.ts](../../packages/human/src/generation/AutoMovieHumanEyelidSurface.ts) | `loop` |
| [generation/AutoMovieHumanF1.ts](../../packages/human/src/generation/AutoMovieHumanF1.ts) | `assemble`, `neutralTarget`, `assembleBody`, `assembleNative`, `nativeFrom`, `armscye`, `nostril`, `mammary`, `valley`, `rootSection`, `fanRoots`, `fanSeams`, `construction`, `sourceScope`, `constructionFrom`, `eyePieces`, `create` |
| [generation/AutoMovieHumanF1Armscye.ts](../../packages/human/src/generation/AutoMovieHumanF1Armscye.ts) | `surface`, `create` |
| [generation/AutoMovieHumanF1Bind.ts](../../packages/human/src/generation/AutoMovieHumanF1Bind.ts) | `apply` |
| [generation/AutoMovieHumanF1BreastProjection.ts](../../packages/human/src/generation/AutoMovieHumanF1BreastProjection.ts) | `prepare`, `reliefs`, `attachment`, `place`, `shift` |
| [generation/AutoMovieHumanF1Centres.ts](../../packages/human/src/generation/AutoMovieHumanF1Centres.ts) | `describe`, `inventory`, `local`, `path`, `turns`, `offsets` |
| [generation/AutoMovieHumanF1Datums.ts](../../packages/human/src/generation/AutoMovieHumanF1Datums.ts) | `legOrigin`, `ear`, `point` |
| [generation/AutoMovieHumanF1Divide.ts](../../packages/human/src/generation/AutoMovieHumanF1Divide.ts) | `create`, `outside` |
| [generation/AutoMovieHumanF1Engineering.ts](../../packages/human/src/generation/AutoMovieHumanF1Engineering.ts) | `resolve` |
| [generation/AutoMovieHumanF1EyeLaw.ts](../../packages/human/src/generation/AutoMovieHumanF1EyeLaw.ts) | `margin`, `point`, `canthi`, `radius` |
| [generation/AutoMovieHumanF1FaceCentres.ts](../../packages/human/src/generation/AutoMovieHumanF1FaceCentres.ts) | `eye`, `muzzle`, `ring`, `orbit`, `wedge`, `nasal` |
| [generation/AutoMovieHumanF1Frames.ts](../../packages/human/src/generation/AutoMovieHumanF1Frames.ts) | `segments`, `joints`, `world` |
| [generation/AutoMovieHumanF1Joints.ts](../../packages/human/src/generation/AutoMovieHumanF1Joints.ts) | `beyond`, `toward` |
| [generation/AutoMovieHumanF1LipsLaw.ts](../../packages/human/src/generation/AutoMovieHumanF1LipsLaw.ts) | `line`, `upper`, `lower` |
| [generation/AutoMovieHumanF1Nails.ts](../../packages/human/src/generation/AutoMovieHumanF1Nails.ts) | `names`, `create`, `all`, `bedded` |
| [generation/AutoMovieHumanF1NativeCalibration.ts](../../packages/human/src/generation/AutoMovieHumanF1NativeCalibration.ts) | `smooth`, `ratio`, `same`, `translated`, `reference`, `readReference` |
| [generation/AutoMovieHumanF1NativeLaw.ts](../../packages/human/src/generation/AutoMovieHumanF1NativeLaw.ts) | `prepare`, `apply`, `tapeFamilies` |
| [generation/AutoMovieHumanF1NativePath.ts](../../packages/human/src/generation/AutoMovieHumanF1NativePath.ts) | `create`, `unchanged`, `trunk` |
| [generation/AutoMovieHumanF1NativeRootLaw.ts](../../packages/human/src/generation/AutoMovieHumanF1NativeRootLaw.ts) | `calibrate`, `prepare` |
| [generation/AutoMovieHumanF1NativeSites.ts](../../packages/human/src/generation/AutoMovieHumanF1NativeSites.ts) | `runs`, `windows`, `maps`, `evaluate`, `carry`, `resolve` |
| [generation/AutoMovieHumanF1NativeTape.ts](../../packages/human/src/generation/AutoMovieHumanF1NativeTape.ts) | `read` |
| [generation/AutoMovieHumanF1NeutralShoulder.ts](../../packages/human/src/generation/AutoMovieHumanF1NeutralShoulder.ts) | `rotation` |
| [generation/AutoMovieHumanF1NeutralThumb.ts](../../packages/human/src/generation/AutoMovieHumanF1NeutralThumb.ts) | `rotation` |
| [generation/AutoMovieHumanF1NoseLaw.ts](../../packages/human/src/generation/AutoMovieHumanF1NoseLaw.ts) | `tip`, `outline` |
| [generation/AutoMovieHumanF1PathLaw.ts](../../packages/human/src/generation/AutoMovieHumanF1PathLaw.ts) | `halfLeast`, `folds`, `skeleton`, `centreLine` |
| [generation/AutoMovieHumanF1Placement.ts](../../packages/human/src/generation/AutoMovieHumanF1Placement.ts) | `NEUTRAL`, `frames`, `frame`, `point`, `points`, `direction`, `path`, `runs`, `place`, `repose` |
| [generation/AutoMovieHumanF1ProjectionConstraint.ts](../../packages/human/src/generation/AutoMovieHumanF1ProjectionConstraint.ts) | `solve` |
| [generation/AutoMovieHumanF1RootRails.ts](../../packages/human/src/generation/AutoMovieHumanF1RootRails.ts) | `forArm` |
| [generation/AutoMovieHumanF1SegmentLengths.ts](../../packages/human/src/generation/AutoMovieHumanF1SegmentLengths.ts) | `reference`, `chain`, `stand`, `local`, `stretch`, `elbow` |
| [generation/AutoMovieHumanF1SourceScope.ts](../../packages/human/src/generation/AutoMovieHumanF1SourceScope.ts) | `resolve` |
| [generation/AutoMovieHumanF1TrunkCentre.ts](../../packages/human/src/generation/AutoMovieHumanF1TrunkCentre.ts) | `centroid`, `line`, `recentre` |
| [generation/AutoMovieHumanF1TrunkLength.ts](../../packages/human/src/generation/AutoMovieHumanF1TrunkLength.ts) | `offset`, `map`, `reliefs`, `preimage`, `carry`, `local` |
| [generation/AutoMovieHumanFacePlan.ts](../../packages/human/src/generation/AutoMovieHumanFacePlan.ts) | `exponent` |
| [generation/AutoMovieHumanFeatureLaws.ts](../../packages/human/src/generation/AutoMovieHumanFeatureLaws.ts) | `template` |
| [generation/AutoMovieHumanFeatureNet.ts](../../packages/human/src/generation/AutoMovieHumanFeatureNet.ts) | `create` |
| [generation/AutoMovieHumanFeatureTemplate.ts](../../packages/human/src/generation/AutoMovieHumanFeatureTemplate.ts) | `between`, `at`, `place`, `height`, `curve`, `read`, `direction`, `union` |
| [generation/AutoMovieHumanFingerBones.ts](../../packages/human/src/generation/AutoMovieHumanFingerBones.ts) | `of` |
| [generation/AutoMovieHumanFootAchilles.ts](../../packages/human/src/generation/AutoMovieHumanFootAchilles.ts) | `knots` |
| [generation/AutoMovieHumanFootArc.ts](../../packages/human/src/generation/AutoMovieHumanFootArc.ts) | `pieces`, `quintic` |
| [generation/AutoMovieHumanFootArch.ts](../../packages/human/src/generation/AutoMovieHumanFootArch.ts) | `dorsum`, `navicular` |
| [generation/AutoMovieHumanFootBody.ts](../../packages/human/src/generation/AutoMovieHumanFootBody.ts) | `of` |
| [generation/AutoMovieHumanFootBodyChain.ts](../../packages/human/src/generation/AutoMovieHumanFootBodyChain.ts) | `of` |
| [generation/AutoMovieHumanFootBones.ts](../../packages/human/src/generation/AutoMovieHumanFootBones.ts) | `of` |
| [generation/AutoMovieHumanFootBreadth.ts](../../packages/human/src/generation/AutoMovieHumanFootBreadth.ts) | `measure` |
| [generation/AutoMovieHumanFootColumn.ts](../../packages/human/src/generation/AutoMovieHumanFootColumn.ts) | `knots`, `centre` |
| [generation/AutoMovieHumanFootColumnLaw.ts](../../packages/human/src/generation/AutoMovieHumanFootColumnLaw.ts) | `plan`, `fit` |
| [generation/AutoMovieHumanFootConnection.ts](../../packages/human/src/generation/AutoMovieHumanFootConnection.ts) | `chord`, `ankle` |
| [generation/AutoMovieHumanFootConstruction.ts](../../packages/human/src/generation/AutoMovieHumanFootConstruction.ts) | `add`, `bones`, `expected`, `owns` |
| [generation/AutoMovieHumanFootCrestForefoot.ts](../../packages/human/src/generation/AutoMovieHumanFootCrestForefoot.ts) | `knots`, `prepareDepth`, `prepareAcross` |
| [generation/AutoMovieHumanFootDorsum.ts](../../packages/human/src/generation/AutoMovieHumanFootDorsum.ts) | `create` |
| [generation/AutoMovieHumanFootEdgeHandover.ts](../../packages/human/src/generation/AutoMovieHumanFootEdgeHandover.ts) | `prepareCorner`, `tangent` |
| [generation/AutoMovieHumanFootFan.ts](../../packages/human/src/generation/AutoMovieHumanFootFan.ts) | `plane`, `station` |
| [generation/AutoMovieHumanFootFrame.ts](../../packages/human/src/generation/AutoMovieHumanFootFrame.ts) | `of` |
| [generation/AutoMovieHumanFootGeometry.ts](../../packages/human/src/generation/AutoMovieHumanFootGeometry.ts) | `wrap`, `sided`, `softMin`, `segmentDistance`, `lerp`, `plus`, `sub`, `scale`, `dot`, `cross`, `unit`, `root` |
| [generation/AutoMovieHumanFootGuide.ts](../../packages/human/src/generation/AutoMovieHumanFootGuide.ts) | `fanned`, `of`, `at` |
| [generation/AutoMovieHumanFootGuideSmoothing.ts](../../packages/human/src/generation/AutoMovieHumanFootGuideSmoothing.ts) | `of` |
| [generation/AutoMovieHumanFootHeads.ts](../../packages/human/src/generation/AutoMovieHumanFootHeads.ts) | `of` |
| [generation/AutoMovieHumanFootHeelCorner.ts](../../packages/human/src/generation/AutoMovieHumanFootHeelCorner.ts) | `knots`, `height` |
| [generation/AutoMovieHumanFootHost.ts](../../packages/human/src/generation/AutoMovieHumanFootHost.ts) | `create`, `place`, `acrossSupport`, `sourcePlan` |
| [generation/AutoMovieHumanFootInterim.ts](../../packages/human/src/generation/AutoMovieHumanFootInterim.ts) | `prepare`, `define`, `of`, `toes` |
| [generation/AutoMovieHumanFootJunction.ts](../../packages/human/src/generation/AutoMovieHumanFootJunction.ts) | `curvature` |
| [generation/AutoMovieHumanFootKnots.ts](../../packages/human/src/generation/AutoMovieHumanFootKnots.ts) | `knots`, `guides` |
| [generation/AutoMovieHumanFootLateralForefoot.ts](../../packages/human/src/generation/AutoMovieHumanFootLateralForefoot.ts) | `knots`, `ringHeight` |
| [generation/AutoMovieHumanFootMalleolus.ts](../../packages/human/src/generation/AutoMovieHumanFootMalleolus.ts) | `of` |
| [generation/AutoMovieHumanFootMalleolusBump.ts](../../packages/human/src/generation/AutoMovieHumanFootMalleolusBump.ts) | `of` |
| [generation/AutoMovieHumanFootMalleolusWindow.ts](../../packages/human/src/generation/AutoMovieHumanFootMalleolusWindow.ts) | `of` |
| [generation/AutoMovieHumanFootPart.ts](../../packages/human/src/generation/AutoMovieHumanFootPart.ts) | `create`, `define`, `controls`, `source` |
| [generation/AutoMovieHumanFootPath.ts](../../packages/human/src/generation/AutoMovieHumanFootPath.ts) | `minimum`, `path` |
| [generation/AutoMovieHumanFootPlaces.ts](../../packages/human/src/generation/AutoMovieHumanFootPlaces.ts) | `ankle`, `dorsum` |
| [generation/AutoMovieHumanFootReflection.ts](../../packages/human/src/generation/AutoMovieHumanFootReflection.ts) | `sample`, `arcs` |
| [generation/AutoMovieHumanFootSectionJets.ts](../../packages/human/src/generation/AutoMovieHumanFootSectionJets.ts) | `prepareJets` |
| [generation/AutoMovieHumanFootSectors.ts](../../packages/human/src/generation/AutoMovieHumanFootSectors.ts) | `piece`, `join` |
| [generation/AutoMovieHumanFootSource.ts](../../packages/human/src/generation/AutoMovieHumanFootSource.ts) | `fromControls`, `prepare`, `at`, `fromRegion` |
| [generation/AutoMovieHumanFootSurface.ts](../../packages/human/src/generation/AutoMovieHumanFootSurface.ts) | `derive` |
| [generation/AutoMovieHumanFootToeBreadth.ts](../../packages/human/src/generation/AutoMovieHumanFootToeBreadth.ts) | `of` |
| [generation/AutoMovieHumanFootToeCap.ts](../../packages/human/src/generation/AutoMovieHumanFootToeCap.ts) | `of` |
| [generation/AutoMovieHumanFootToeChain.ts](../../packages/human/src/generation/AutoMovieHumanFootToeChain.ts) | `of`, `nail` |
| [generation/AutoMovieHumanFootToeJoints.ts](../../packages/human/src/generation/AutoMovieHumanFootToeJoints.ts) | `of` |
| [generation/AutoMovieHumanFootToeLines.ts](../../packages/human/src/generation/AutoMovieHumanFootToeLines.ts) | `of` |
| [generation/AutoMovieHumanFootToePulp.ts](../../packages/human/src/generation/AutoMovieHumanFootToePulp.ts) | `prepareFactor` |
| [generation/AutoMovieHumanFootToeRoot.ts](../../packages/human/src/generation/AutoMovieHumanFootToeRoot.ts) | `of` |
| [generation/AutoMovieHumanFootToeRootFlare.ts](../../packages/human/src/generation/AutoMovieHumanFootToeRootFlare.ts) | `prepareFactor` |
| [generation/AutoMovieHumanFootToeSection.ts](../../packages/human/src/generation/AutoMovieHumanFootToeSection.ts) | `of` |
| [generation/AutoMovieHumanFootToeShaft.ts](../../packages/human/src/generation/AutoMovieHumanFootToeShaft.ts) | `half` |
| [generation/AutoMovieHumanFootToeSources.ts](../../packages/human/src/generation/AutoMovieHumanFootToeSources.ts) | `names`, `create` |
| [generation/AutoMovieHumanFootToeSpacing.ts](../../packages/human/src/generation/AutoMovieHumanFootToeSpacing.ts) | `limit` |
| [generation/AutoMovieHumanFootToeSpan.ts](../../packages/human/src/generation/AutoMovieHumanFootToeSpan.ts) | `of` |
| [generation/AutoMovieHumanFootToeStations.ts](../../packages/human/src/generation/AutoMovieHumanFootToeStations.ts) | `of` |
| [generation/AutoMovieHumanFootToeTaper.ts](../../packages/human/src/generation/AutoMovieHumanFootToeTaper.ts) | `prepareTaper` |
| [generation/AutoMovieHumanFootWebLine.ts](../../packages/human/src/generation/AutoMovieHumanFootWebLine.ts) | `of` |
| [generation/AutoMovieHumanFootWebRing.ts](../../packages/human/src/generation/AutoMovieHumanFootWebRing.ts) | `of` |
| [generation/AutoMovieHumanForearmBelly.ts](../../packages/human/src/generation/AutoMovieHumanForearmBelly.ts) | `girthAtJunction`, `end`, `piece` |
| [generation/AutoMovieHumanGlutealConnection.ts](../../packages/human/src/generation/AutoMovieHumanGlutealConnection.ts) | `create` |
| [generation/AutoMovieHumanGlutealCut.ts](../../packages/human/src/generation/AutoMovieHumanGlutealCut.ts) | `create`, `records` |
| [generation/AutoMovieHumanGlutealDome.ts](../../packages/human/src/generation/AutoMovieHumanGlutealDome.ts) | `create` |
| [generation/AutoMovieHumanGlutealFrame.ts](../../packages/human/src/generation/AutoMovieHumanGlutealFrame.ts) | `create` |
| [generation/AutoMovieHumanGlutealParent.ts](../../packages/human/src/generation/AutoMovieHumanGlutealParent.ts) | `trunkOnly`, `create` |
| [generation/AutoMovieHumanGlutealRelief.ts](../../packages/human/src/generation/AutoMovieHumanGlutealRelief.ts) | `create` |
| [generation/AutoMovieHumanGrooveFade.ts](../../packages/human/src/generation/AutoMovieHumanGrooveFade.ts) | `narrowed`, `admitted`, `holds`, `anchors`, `share` |
| [generation/AutoMovieHumanHandAttachment.ts](../../packages/human/src/generation/AutoMovieHumanHandAttachment.ts) | `attach` |
| [generation/AutoMovieHumanHandBones.ts](../../packages/human/src/generation/AutoMovieHumanHandBones.ts) | `of`, `sided`, `crease` |
| [generation/AutoMovieHumanHandConstruction.ts](../../packages/human/src/generation/AutoMovieHumanHandConstruction.ts) | `fixedContour`, `build` |
| [generation/AutoMovieHumanHandDigitBones.ts](../../packages/human/src/generation/AutoMovieHumanHandDigitBones.ts) | `onBones` |
| [generation/AutoMovieHumanHandDigitChain.ts](../../packages/human/src/generation/AutoMovieHumanHandDigitChain.ts) | `fingerOf` |
| [generation/AutoMovieHumanHandDigitLaw.ts](../../packages/human/src/generation/AutoMovieHumanHandDigitLaw.ts) | `linePoint`, `lineTangent`, `digitAxes`, `digit` |
| [generation/AutoMovieHumanHandEvents.ts](../../packages/human/src/generation/AutoMovieHumanHandEvents.ts) | `events` |
| [generation/AutoMovieHumanHandFingers.ts](../../packages/human/src/generation/AutoMovieHumanHandFingers.ts) | `digitsOf` |
| [generation/AutoMovieHumanHandForm.ts](../../packages/human/src/generation/AutoMovieHumanHandForm.ts) | `form`, `omega` |
| [generation/AutoMovieHumanHandHeel.ts](../../packages/human/src/generation/AutoMovieHumanHandHeel.ts) | `prepareHeel`, `prepareCreaseJet` |
| [generation/AutoMovieHumanHandJoints.ts](../../packages/human/src/generation/AutoMovieHumanHandJoints.ts) | `jointsOf`, `frameOf`, `proximal`, `knuckles` |
| [generation/AutoMovieHumanHandMap.ts](../../packages/human/src/generation/AutoMovieHumanHandMap.ts) | `handPoint` |
| [generation/AutoMovieHumanHandPalm.ts](../../packages/human/src/generation/AutoMovieHumanHandPalm.ts) | `fixedPoint`, `fixedCurve`, `fixedSection`, `contourCoordinates`, `attachFixed`, `openTerminal`, `palmOf` |
| [generation/AutoMovieHumanHandParent.ts](../../packages/human/src/generation/AutoMovieHumanHandParent.ts) | `prepare`, `fromControls` |
| [generation/AutoMovieHumanHandParentRead.ts](../../packages/human/src/generation/AutoMovieHumanHandParentRead.ts) | `locate`, `section` |
| [generation/AutoMovieHumanHandPosture.ts](../../packages/human/src/generation/AutoMovieHumanHandPosture.ts) | `thumbRest` |
| [generation/AutoMovieHumanHandSide.ts](../../packages/human/src/generation/AutoMovieHumanHandSide.ts) | `sided`, `sidedFrame`, `reflect` |
| [generation/AutoMovieHumanHandSkinTargets.ts](../../packages/human/src/generation/AutoMovieHumanHandSkinTargets.ts) | `skinTargets` |
| [generation/AutoMovieHumanHandSolve.ts](../../packages/human/src/generation/AutoMovieHumanHandSolve.ts) | `solve` |
| [generation/AutoMovieHumanHandStar.ts](../../packages/human/src/generation/AutoMovieHumanHandStar.ts) | `star`, `starPoint`, `wholeSkin`, `preparePalm` |
| [generation/AutoMovieHumanHandVector.ts](../../packages/human/src/generation/AutoMovieHumanHandVector.ts) | `across`, `mean`, `softMax`, `hull` |
| [generation/AutoMovieHumanHandWeb.ts](../../packages/human/src/generation/AutoMovieHumanHandWeb.ts) | `rootOf`, `crestOf`, `arcPoints`, `firstOf` |
| [generation/AutoMovieHumanHandWebCrest.ts](../../packages/human/src/generation/AutoMovieHumanHandWebCrest.ts) | `pair` |
| [generation/AutoMovieHumanHandWindow.ts](../../packages/human/src/generation/AutoMovieHumanHandWindow.ts) | `bump`, `ellipse`, `mass` |
| [generation/AutoMovieHumanHeadAnatomy.ts](../../packages/human/src/generation/AutoMovieHumanHeadAnatomy.ts) | `resolve` |
| [generation/AutoMovieHumanHeadAnchors.ts](../../packages/human/src/generation/AutoMovieHumanHeadAnchors.ts) | `of` |
| [generation/AutoMovieHumanHeadArcs.ts](../../packages/human/src/generation/AutoMovieHumanHeadArcs.ts) | `of`, `tragionDrop` |
| [generation/AutoMovieHumanHeadBackProfile.ts](../../packages/human/src/generation/AutoMovieHumanHeadBackProfile.ts) | `at` |
| [generation/AutoMovieHumanHeadCaliper.ts](../../packages/human/src/generation/AutoMovieHumanHeadCaliper.ts) | `close` |
| [generation/AutoMovieHumanHeadCanonical.ts](../../packages/human/src/generation/AutoMovieHumanHeadCanonical.ts) | `of`, `prepare` |
| [generation/AutoMovieHumanHeadComposer.ts](../../packages/human/src/generation/AutoMovieHumanHeadComposer.ts) | `prepare`, `define`, `compose` |
| [generation/AutoMovieHumanHeadDome.ts](../../packages/human/src/generation/AutoMovieHumanHeadDome.ts) | `attempt`, `of`, `sagitta` |
| [generation/AutoMovieHumanHeadDomeHost.ts](../../packages/human/src/generation/AutoMovieHumanHeadDomeHost.ts) | `radius`, `attachment`, `contact` |
| [generation/AutoMovieHumanHeadEarFrame.ts](../../packages/human/src/generation/AutoMovieHumanHeadEarFrame.ts) | `of` |
| [generation/AutoMovieHumanHeadEarParts.ts](../../packages/human/src/generation/AutoMovieHumanHeadEarParts.ts) | `of` |
| [generation/AutoMovieHumanHeadEarPlate.ts](../../packages/human/src/generation/AutoMovieHumanHeadEarPlate.ts) | `of` |
| [generation/AutoMovieHumanHeadEarRidge.ts](../../packages/human/src/generation/AutoMovieHumanHeadEarRidge.ts) | `of`, `port` |
| [generation/AutoMovieHumanHeadEarRidgeAxis.ts](../../packages/human/src/generation/AutoMovieHumanHeadEarRidgeAxis.ts) | `of` |
| [generation/AutoMovieHumanHeadEyeMargin.ts](../../packages/human/src/generation/AutoMovieHumanHeadEyeMargin.ts) | `margin` |
| [generation/AutoMovieHumanHeadEyeParts.ts](../../packages/human/src/generation/AutoMovieHumanHeadEyeParts.ts) | `of` |
| [generation/AutoMovieHumanHeadFeatures.ts](../../packages/human/src/generation/AutoMovieHumanHeadFeatures.ts) | `of`, `names`, `prepare` |
| [generation/AutoMovieHumanHeadFrontSource.ts](../../packages/human/src/generation/AutoMovieHumanHeadFrontSource.ts) | `of` |
| [generation/AutoMovieHumanHeadInnerParts.ts](../../packages/human/src/generation/AutoMovieHumanHeadInnerParts.ts) | `of` |
| [generation/AutoMovieHumanHeadInputs.ts](../../packages/human/src/generation/AutoMovieHumanHeadInputs.ts) | `of` |
| [generation/AutoMovieHumanHeadLandmarks.ts](../../packages/human/src/generation/AutoMovieHumanHeadLandmarks.ts) | `compile`, `layout`, `atTragion` |
| [generation/AutoMovieHumanHeadLane.ts](../../packages/human/src/generation/AutoMovieHumanHeadLane.ts) | `create`, `prepare` |
| [generation/AutoMovieHumanHeadLayout.ts](../../packages/human/src/generation/AutoMovieHumanHeadLayout.ts) | `create`, `seat` |
| [generation/AutoMovieHumanHeadLipContact.ts](../../packages/human/src/generation/AutoMovieHumanHeadLipContact.ts) | `create` |
| [generation/AutoMovieHumanHeadLipPart.ts](../../packages/human/src/generation/AutoMovieHumanHeadLipPart.ts) | `of`, `midline` |
| [generation/AutoMovieHumanHeadMassPart.ts](../../packages/human/src/generation/AutoMovieHumanHeadMassPart.ts) | `of`, `cervical`, `frontAt`, `frontRadiusAt`, `sideAt`, `halfWidth` |
| [generation/AutoMovieHumanHeadMassProfile.ts](../../packages/human/src/generation/AutoMovieHumanHeadMassProfile.ts) | `shoulder`, `centreAt`, `smooth` |
| [generation/AutoMovieHumanHeadMassSource.ts](../../packages/human/src/generation/AutoMovieHumanHeadMassSource.ts) | `of`, `prepare` |
| [generation/AutoMovieHumanHeadMath.ts](../../packages/human/src/generation/AutoMovieHumanHeadMath.ts) | `crownShare`, `outermost`, `flat`, `joined`, `softMax`, `lame`, `bell4`, `bell`, `bell2`, `rounded`, `softMin`, `mean`, `dist`, `mix`, `centroid`, `sub`, `uniform`, `lifted` |
| [generation/AutoMovieHumanHeadMedianProfile.ts](../../packages/human/src/generation/AutoMovieHumanHeadMedianProfile.ts) | `profileAt` |
| [generation/AutoMovieHumanHeadNeckBase.ts](../../packages/human/src/generation/AutoMovieHumanHeadNeckBase.ts) | `create` |
| [generation/AutoMovieHumanHeadNeckBaseTrial.ts](../../packages/human/src/generation/AutoMovieHumanHeadNeckBaseTrial.ts) | `prepareNative`, `create` |
| [generation/AutoMovieHumanHeadNeckCurves.ts](../../packages/human/src/generation/AutoMovieHumanHeadNeckCurves.ts) | `of`, `define`, `close` |
| [generation/AutoMovieHumanHeadNeckLayout.ts](../../packages/human/src/generation/AutoMovieHumanHeadNeckLayout.ts) | `create`, `define`, `close` |
| [generation/AutoMovieHumanHeadNeckScalars.ts](../../packages/human/src/generation/AutoMovieHumanHeadNeckScalars.ts) | `axis`, `create`, `height` |
| [generation/AutoMovieHumanHeadNose.ts](../../packages/human/src/generation/AutoMovieHumanHeadNose.ts) | `prepareHeight` |
| [generation/AutoMovieHumanHeadNoseAla.ts](../../packages/human/src/generation/AutoMovieHumanHeadNoseAla.ts) | `lobes` |
| [generation/AutoMovieHumanHeadNoseBase.ts](../../packages/human/src/generation/AutoMovieHumanHeadNoseBase.ts) | `line`, `floor`, `filleted` |
| [generation/AutoMovieHumanHeadNoseBridge.ts](../../packages/human/src/generation/AutoMovieHumanHeadNoseBridge.ts) | `prepareRidge` |
| [generation/AutoMovieHumanHeadNoseFrame.ts](../../packages/human/src/generation/AutoMovieHumanHeadNoseFrame.ts) | `at` |
| [generation/AutoMovieHumanHeadNosePart.ts](../../packages/human/src/generation/AutoMovieHumanHeadNosePart.ts) | `of` |
| [generation/AutoMovieHumanHeadNoseTip.ts](../../packages/human/src/generation/AutoMovieHumanHeadNoseTip.ts) | `ball` |
| [generation/AutoMovieHumanHeadOriginalSources.ts](../../packages/human/src/generation/AutoMovieHumanHeadOriginalSources.ts) | `names`, `tapeInvariant`, `create` |
| [generation/AutoMovieHumanHeadPose.ts](../../packages/human/src/generation/AutoMovieHumanHeadPose.ts) | `create` |
| [generation/AutoMovieHumanHeadSectionConstraints.ts](../../packages/human/src/generation/AutoMovieHumanHeadSectionConstraints.ts) | `lateral`, `frontal` |
| [generation/AutoMovieHumanHeadSourceAxis.ts](../../packages/human/src/generation/AutoMovieHumanHeadSourceAxis.ts) | `of` |
| [generation/AutoMovieHumanHeadTape.ts](../../packages/human/src/generation/AutoMovieHumanHeadTape.ts) | `close`, `maximum` |
| [generation/AutoMovieHumanHeadTapeBrow.ts](../../packages/human/src/generation/AutoMovieHumanHeadTapeBrow.ts) | `maximum` |
| [generation/AutoMovieHumanHeadTapeSource.ts](../../packages/human/src/generation/AutoMovieHumanHeadTapeSource.ts) | `of`, `plane`, `at`, `measure` |
| [generation/AutoMovieHumanHeadTapeStation.ts](../../packages/human/src/generation/AutoMovieHumanHeadTapeStation.ts) | `prepare`, `create`, `partition`, `vector` |
| [generation/AutoMovieHumanHeadTree.ts](../../packages/human/src/generation/AutoMovieHumanHeadTree.ts) | `of`, `source`, `leaf`, `view` |
| [generation/AutoMovieHumanHeadVault.ts](../../packages/human/src/generation/AutoMovieHumanHeadVault.ts) | `cranialFront`, `frontTaper`, `gauge`, `cranialBack`, `backProfile`, `cranialWidth`, `cranial`, `closing`, `vaultPower` |
| [generation/AutoMovieHumanInterosseousValley.ts](../../packages/human/src/generation/AutoMovieHumanInterosseousValley.ts) | `depth` |
| [generation/AutoMovieHumanJoinLoop.ts](../../packages/human/src/generation/AutoMovieHumanJoinLoop.ts) | `address`, `create` |
| [generation/AutoMovieHumanKnotRule.ts](../../packages/human/src/generation/AutoMovieHumanKnotRule.ts) | `knots` |
| [generation/AutoMovieHumanKnuckleSection.ts](../../packages/human/src/generation/AutoMovieHumanKnuckleSection.ts) | `measure` |
| [generation/AutoMovieHumanLandmarkSurface.ts](../../packages/human/src/generation/AutoMovieHumanLandmarkSurface.ts) | `create` |
| [generation/AutoMovieHumanLegAnkleSeam.ts](../../packages/human/src/generation/AutoMovieHumanLegAnkleSeam.ts) | `ring`, `residual`, `lift` |
| [generation/AutoMovieHumanLegAxis.ts](../../packages/human/src/generation/AutoMovieHumanLegAxis.ts) | `of`, `interpolated`, `frameAt`, `frameRate` |
| [generation/AutoMovieHumanLegBones.ts](../../packages/human/src/generation/AutoMovieHumanLegBones.ts) | `of` |
| [generation/AutoMovieHumanLegCentreLine.ts](../../packages/human/src/generation/AutoMovieHumanLegCentreLine.ts) | `of` |
| [generation/AutoMovieHumanLegChain.ts](../../packages/human/src/generation/AutoMovieHumanLegChain.ts) | `joints`, `of`, `kept`, `neighboured` |
| [generation/AutoMovieHumanLegConstruction.ts](../../packages/human/src/generation/AutoMovieHumanLegConstruction.ts) | `apply`, `add` |
| [generation/AutoMovieHumanLegCrotchFillet.ts](../../packages/human/src/generation/AutoMovieHumanLegCrotchFillet.ts) | `of` |
| [generation/AutoMovieHumanLegCrotchHeight.ts](../../packages/human/src/generation/AutoMovieHumanLegCrotchHeight.ts) | `of` |
| [generation/AutoMovieHumanLegCrotchRoot.ts](../../packages/human/src/generation/AutoMovieHumanLegCrotchRoot.ts) | `arcs`, `phases`, `ring`, `of`, `start` |
| [generation/AutoMovieHumanLegDistal.ts](../../packages/human/src/generation/AutoMovieHumanLegDistal.ts) | `retain` |
| [generation/AutoMovieHumanLegGirth.ts](../../packages/human/src/generation/AutoMovieHumanLegGirth.ts) | `ratioAt`, `tapeStation`, `of` |
| [generation/AutoMovieHumanLegGuides.ts](../../packages/human/src/generation/AutoMovieHumanLegGuides.ts) | `shape` |
| [generation/AutoMovieHumanLegHull.ts](../../packages/human/src/generation/AutoMovieHumanLegHull.ts) | `girth` |
| [generation/AutoMovieHumanLegLaw.ts](../../packages/human/src/generation/AutoMovieHumanLegLaw.ts) | `reachOf`, `prepare`, `level`, `forward`, `axisCurves`, `lateral`, `coarsest`, `unit`, `prepareBare`, `preparePoints` |
| [generation/AutoMovieHumanLegLaws.ts](../../packages/human/src/generation/AutoMovieHumanLegLaws.ts) | `of` |
| [generation/AutoMovieHumanLegMassPrior.ts](../../packages/human/src/generation/AutoMovieHumanLegMassPrior.ts) | `offset` |
| [generation/AutoMovieHumanLegProfile.ts](../../packages/human/src/generation/AutoMovieHumanLegProfile.ts) | `joined`, `channel`, `reach` |
| [generation/AutoMovieHumanLegProximal.ts](../../packages/human/src/generation/AutoMovieHumanLegProximal.ts) | `create` |
| [generation/AutoMovieHumanLegReflection.ts](../../packages/human/src/generation/AutoMovieHumanLegReflection.ts) | `placed`, `sided` |
| [generation/AutoMovieHumanLegRegion.ts](../../packages/human/src/generation/AutoMovieHumanLegRegion.ts) | `fromControls` |
| [generation/AutoMovieHumanLegReliefWindow.ts](../../packages/human/src/generation/AutoMovieHumanLegReliefWindow.ts) | `bump`, `create` |
| [generation/AutoMovieHumanLegReliefs.ts](../../packages/human/src/generation/AutoMovieHumanLegReliefs.ts) | `of` |
| [generation/AutoMovieHumanLegRingRow.ts](../../packages/human/src/generation/AutoMovieHumanLegRingRow.ts) | `of` |
| [generation/AutoMovieHumanLegSection.ts](../../packages/human/src/generation/AutoMovieHumanLegSection.ts) | `of` |
| [generation/AutoMovieHumanLegSectionLaw.ts](../../packages/human/src/generation/AutoMovieHumanLegSectionLaw.ts) | `of`, `radii`, `points` |
| [generation/AutoMovieHumanLegSectionProportion.ts](../../packages/human/src/generation/AutoMovieHumanLegSectionProportion.ts) | `at`, `box` |
| [generation/AutoMovieHumanLegSites.ts](../../packages/human/src/generation/AutoMovieHumanLegSites.ts) | `calf`, `thighDepth`, `ankle` |
| [generation/AutoMovieHumanLegSourceFamily.ts](../../packages/human/src/generation/AutoMovieHumanLegSourceFamily.ts) | `create` |
| [generation/AutoMovieHumanLegSources.ts](../../packages/human/src/generation/AutoMovieHumanLegSources.ts) | `create` |
| [generation/AutoMovieHumanLegStand.ts](../../packages/human/src/generation/AutoMovieHumanLegStand.ts) | `of` |
| [generation/AutoMovieHumanLegStations.ts](../../packages/human/src/generation/AutoMovieHumanLegStations.ts) | `range`, `heightAt`, `layers` |
| [generation/AutoMovieHumanLegTube.ts](../../packages/human/src/generation/AutoMovieHumanLegTube.ts) | `of` |
| [generation/AutoMovieHumanLegVector.ts](../../packages/human/src/generation/AutoMovieHumanLegVector.ts) | `sub`, `dot`, `lerp`, `rotate` |
| [generation/AutoMovieHumanLegWalk.ts](../../packages/human/src/generation/AutoMovieHumanLegWalk.ts) | `define`, `reparent`, `create`, `source` |
| [generation/AutoMovieHumanLimbFrame.ts](../../packages/human/src/generation/AutoMovieHumanLimbFrame.ts) | `carry`, `frame`, `normal`, `mirror`, `controls`, `layer`, `layers` |
| [generation/AutoMovieHumanLimbRest.ts](../../packages/human/src/generation/AutoMovieHumanLimbRest.ts) | `create` |
| [generation/AutoMovieHumanLimbRootStrip.ts](../../packages/human/src/generation/AutoMovieHumanLimbRootStrip.ts) | `strip`, `under`, `basis`, `jet`, `prepareJet`, `edge` |
| [generation/AutoMovieHumanLimbSources.ts](../../packages/human/src/generation/AutoMovieHumanLimbSources.ts) | `names`, `create` |
| [generation/AutoMovieHumanLumbarSection.ts](../../packages/human/src/generation/AutoMovieHumanLumbarSection.ts) | `box` |
| [generation/AutoMovieHumanMassInterim.ts](../../packages/human/src/generation/AutoMovieHumanMassInterim.ts) | `breastAmplitude`, `glutealAmplitude`, `breast`, `gluteal` |
| [generation/AutoMovieHumanMassPart.ts](../../packages/human/src/generation/AutoMovieHumanMassPart.ts) | `create`, `define` |
| [generation/AutoMovieHumanMassSource.ts](../../packages/human/src/generation/AutoMovieHumanMassSource.ts) | `seed`, `rebase` |
| [generation/AutoMovieHumanMaterialPath.ts](../../packages/human/src/generation/AutoMovieHumanMaterialPath.ts) | `create`, `map` |
| [generation/AutoMovieHumanMetacarpalArch.ts](../../packages/human/src/generation/AutoMovieHumanMetacarpalArch.ts) | `radius`, `arc` |
| [generation/AutoMovieHumanMoundLaw.ts](../../packages/human/src/generation/AutoMovieHumanMoundLaw.ts) | `volume`, `projection`, `mound` |
| [generation/AutoMovieHumanMouth.ts](../../packages/human/src/generation/AutoMovieHumanMouth.ts) | `create`, `contactAt`, `slitAt`, `sweepAt` |
| [generation/AutoMovieHumanMouthArch.ts](../../packages/human/src/generation/AutoMovieHumanMouthArch.ts) | `arch`, `place`, `beta` |
| [generation/AutoMovieHumanNail.ts](../../packages/human/src/generation/AutoMovieHumanNail.ts) | `owns`, `sink`, `step`, `create` |
| [generation/AutoMovieHumanNailFold.ts](../../packages/human/src/generation/AutoMovieHumanNailFold.ts) | `height` |
| [generation/AutoMovieHumanNailLoop.ts](../../packages/human/src/generation/AutoMovieHumanNailLoop.ts) | `create` |
| [generation/AutoMovieHumanNailPlate.ts](../../packages/human/src/generation/AutoMovieHumanNailPlate.ts) | `size`, `across`, `point` |
| [generation/AutoMovieHumanNativeCalipers.ts](../../packages/human/src/generation/AutoMovieHumanNativeCalipers.ts) | `read` |
| [generation/AutoMovieHumanNativeControlLaw.ts](../../packages/human/src/generation/AutoMovieHumanNativeControlLaw.ts) | `section`, `root`, `skinPath`, `outline` |
| [generation/AutoMovieHumanNativeFamily.ts](../../packages/human/src/generation/AutoMovieHumanNativeFamily.ts) | `create` |
| [generation/AutoMovieHumanNativeFeatureLaw.ts](../../packages/human/src/generation/AutoMovieHumanNativeFeatureLaw.ts) | `resolve` |
| [generation/AutoMovieHumanNativeGirthClosure.ts](../../packages/human/src/generation/AutoMovieHumanNativeGirthClosure.ts) | `tape`, `shift`, `solve` |
| [generation/AutoMovieHumanNativeProjectionPath.ts](../../packages/human/src/generation/AutoMovieHumanNativeProjectionPath.ts) | `prepare` |
| [generation/AutoMovieHumanNativeRadialContact.ts](../../packages/human/src/generation/AutoMovieHumanNativeRadialContact.ts) | `seed` |
| [generation/AutoMovieHumanNativeScaleCentre.ts](../../packages/human/src/generation/AutoMovieHumanNativeScaleCentre.ts) | `apply` |
| [generation/AutoMovieHumanNativeScaleProfile.ts](../../packages/human/src/generation/AutoMovieHumanNativeScaleProfile.ts) | `create`, `constant`, `handoff`, `centre`, `of` |
| [generation/AutoMovieHumanNativeSiteReaches.ts](../../packages/human/src/generation/AutoMovieHumanNativeSiteReaches.ts) | `split`, `tissue`, `extreme` |
| [generation/AutoMovieHumanNativeSiteSection.ts](../../packages/human/src/generation/AutoMovieHumanNativeSiteSection.ts) | `solve` |
| [generation/AutoMovieHumanNativeSourceLaw.ts](../../packages/human/src/generation/AutoMovieHumanNativeSourceLaw.ts) | `translate`, `create` |
| [generation/AutoMovieHumanNeckBoundary.ts](../../packages/human/src/generation/AutoMovieHumanNeckBoundary.ts) | `create` |
| [generation/AutoMovieHumanNeckConstruction.ts](../../packages/human/src/generation/AutoMovieHumanNeckConstruction.ts) | `generate`, `define` |
| [generation/AutoMovieHumanNeckSource.ts](../../packages/human/src/generation/AutoMovieHumanNeckSource.ts) | `of`, `point` |
| [generation/AutoMovieHumanNeckSurface.ts](../../packages/human/src/generation/AutoMovieHumanNeckSurface.ts) | `derive` |
| [generation/AutoMovieHumanNeckSurfaceSampling.ts](../../packages/human/src/generation/AutoMovieHumanNeckSurfaceSampling.ts) | `section`, `scaled` |
| [generation/AutoMovieHumanPalmPalmarSector.ts](../../packages/human/src/generation/AutoMovieHumanPalmPalmarSector.ts) | `arc` |
| [generation/AutoMovieHumanPalmRelief.ts](../../packages/human/src/generation/AutoMovieHumanPalmRelief.ts) | `ring` |
| [generation/AutoMovieHumanPathRuns.ts](../../packages/human/src/generation/AutoMovieHumanPathRuns.ts) | `joints`, `smooth`, `length`, `nearest`, `ends`, `place`, `map`, `rounded`, `cornered`, `extreme` |
| [generation/AutoMovieHumanPeriodicRailRange.ts](../../packages/human/src/generation/AutoMovieHumanPeriodicRailRange.ts) | `of` |
| [generation/AutoMovieHumanReferenceOutlines.ts](../../packages/human/src/generation/AutoMovieHumanReferenceOutlines.ts) | `at` |
| [generation/AutoMovieHumanRootMerge.ts](../../packages/human/src/generation/AutoMovieHumanRootMerge.ts) | `register`, `extend`, `merge`, `size` |
| [generation/AutoMovieHumanScapularMass.ts](../../packages/human/src/generation/AutoMovieHumanScapularMass.ts) | `feature`, `create` |
| [generation/AutoMovieHumanSegmentFrame.ts](../../packages/human/src/generation/AutoMovieHumanSegmentFrame.ts) | `fromYZ`, `fromYX`, `fromXY`, `parallel`, `humerus`, `forearm`, `femur`, `matrix`, `columns`, `toLocal`, `toLocalDirection`, `toWorld`, `toWorldDirection`, `compose`, `inverse`, `relative`, `mirror`, `chain`, `world`, `about`, `cardanZXY`, `eulerYXY`, `multiply`, `multiplyVector`, `transpose`, `mid`, `sub`, `add`, `scale`, `dot`, `cross`, `unit`, `perpendicular` |
| [generation/AutoMovieHumanSegmentScaling.ts](../../packages/human/src/generation/AutoMovieHumanSegmentScaling.ts) | `spread`, `chain` |
| [generation/AutoMovieHumanShoulderCap.ts](../../packages/human/src/generation/AutoMovieHumanShoulderCap.ts) | `extreme`, `create` |
| [generation/AutoMovieHumanShoulderDatum.ts](../../packages/human/src/generation/AutoMovieHumanShoulderDatum.ts) | `overlapStation`, `create` |
| [generation/AutoMovieHumanShoulderGirdle.ts](../../packages/human/src/generation/AutoMovieHumanShoulderGirdle.ts) | `section` |
| [generation/AutoMovieHumanShoulderJoint.ts](../../packages/human/src/generation/AutoMovieHumanShoulderJoint.ts) | `of` |
| [generation/AutoMovieHumanShoulderLine.ts](../../packages/human/src/generation/AutoMovieHumanShoulderLine.ts) | `create` |
| [generation/AutoMovieHumanShoulderRing.ts](../../packages/human/src/generation/AutoMovieHumanShoulderRing.ts) | `wall`, `prepareControls` |
| [generation/AutoMovieHumanSiteConstraints.ts](../../packages/human/src/generation/AutoMovieHumanSiteConstraints.ts) | `create` |
| [generation/AutoMovieHumanSiteControls.ts](../../packages/human/src/generation/AutoMovieHumanSiteControls.ts) | `prepare`, `native`, `outline` |
| [generation/AutoMovieHumanSiteDefinition.ts](../../packages/human/src/generation/AutoMovieHumanSiteDefinition.ts) | `of`, `publish` |
| [generation/AutoMovieHumanSiteRegionControls.ts](../../packages/human/src/generation/AutoMovieHumanSiteRegionControls.ts) | `create` |
| [generation/AutoMovieHumanSiteViewPart.ts](../../packages/human/src/generation/AutoMovieHumanSiteViewPart.ts) | `lazy`, `loft`, `create` |
| [generation/AutoMovieHumanSkeletonChain.ts](../../packages/human/src/generation/AutoMovieHumanSkeletonChain.ts) | `start`, `stop`, `axis`, `end`, `girth`, `level`, `mean`, `distance`, `lerp` |
| [generation/AutoMovieHumanSkeletonLaw.ts](../../packages/human/src/generation/AutoMovieHumanSkeletonLaw.ts) | `derive`, `define`, `body`, `complete` |
| [generation/AutoMovieHumanSkinCutLoop.ts](../../packages/human/src/generation/AutoMovieHumanSkinCutLoop.ts) | `shares` |
| [generation/AutoMovieHumanSkinDatum.ts](../../packages/human/src/generation/AutoMovieHumanSkinDatum.ts) | `skin`, `attach` |
| [generation/AutoMovieHumanSpinalGroove.ts](../../packages/human/src/generation/AutoMovieHumanSpinalGroove.ts) | `feature`, `create` |
| [generation/AutoMovieHumanSpinalProfile.ts](../../packages/human/src/generation/AutoMovieHumanSpinalProfile.ts) | `height` |
| [generation/AutoMovieHumanStandingRoot.ts](../../packages/human/src/generation/AutoMovieHumanStandingRoot.ts) | `place` |
| [generation/AutoMovieHumanSternalNotch.ts](../../packages/human/src/generation/AutoMovieHumanSternalNotch.ts) | `frame`, `feature`, `create` |
| [generation/AutoMovieHumanSternalNotchProfile.ts](../../packages/human/src/generation/AutoMovieHumanSternalNotchProfile.ts) | `height` |
| [generation/AutoMovieHumanSuprapatella.ts](../../packages/human/src/generation/AutoMovieHumanSuprapatella.ts) | `height` |
| [generation/AutoMovieHumanThumbAdduction.ts](../../packages/human/src/generation/AutoMovieHumanThumbAdduction.ts) | `line` |
| [generation/AutoMovieHumanThumbBones.ts](../../packages/human/src/generation/AutoMovieHumanThumbBones.ts) | `of` |
| [generation/AutoMovieHumanTipDome.ts](../../packages/human/src/generation/AutoMovieHumanTipDome.ts) | `start` |
| [generation/AutoMovieHumanToePart.ts](../../packages/human/src/generation/AutoMovieHumanToePart.ts) | `create`, `define`, `source` |
| [generation/AutoMovieHumanToeVertical.ts](../../packages/human/src/generation/AutoMovieHumanToeVertical.ts) | `create` |
| [generation/AutoMovieHumanTrunkAssembly.ts](../../packages/human/src/generation/AutoMovieHumanTrunkAssembly.ts) | `controls` |
| [generation/AutoMovieHumanTrunkAxis.ts](../../packages/human/src/generation/AutoMovieHumanTrunkAxis.ts) | `create` |
| [generation/AutoMovieHumanTrunkBuild.ts](../../packages/human/src/generation/AutoMovieHumanTrunkBuild.ts) | `withHead`, `create`, `define` |
| [generation/AutoMovieHumanTrunkChains.ts](../../packages/human/src/generation/AutoMovieHumanTrunkChains.ts) | `build` |
| [generation/AutoMovieHumanTrunkClosure.ts](../../packages/human/src/generation/AutoMovieHumanTrunkClosure.ts) | `girthAt`, `tapes`, `paths`, `groin` |
| [generation/AutoMovieHumanTrunkColumn.ts](../../packages/human/src/generation/AutoMovieHumanTrunkColumn.ts) | `create` |
| [generation/AutoMovieHumanTrunkConnection.ts](../../packages/human/src/generation/AutoMovieHumanTrunkConnection.ts) | `normal`, `captureOriginal`, `apply` |
| [generation/AutoMovieHumanTrunkConstruction.ts](../../packages/human/src/generation/AutoMovieHumanTrunkConstruction.ts) | `apply`, `prepare`, `loft` |
| [generation/AutoMovieHumanTrunkFeatureFrame.ts](../../packages/human/src/generation/AutoMovieHumanTrunkFeatureFrame.ts) | `create`, `midline`, `local`, `body`, `mirror` |
| [generation/AutoMovieHumanTrunkFeatureProfile.ts](../../packages/human/src/generation/AutoMovieHumanTrunkFeatureProfile.ts) | `bump`, `dome`, `rho` |
| [generation/AutoMovieHumanTrunkFeatures.ts](../../packages/human/src/generation/AutoMovieHumanTrunkFeatures.ts) | `phaseAt`, `baseSurface`, `breastDome`, `breasts`, `glutealDome`, `buttocks`, `scapulae`, `midline`, `all`, `guarded` |
| [generation/AutoMovieHumanTrunkGlutealCleft.ts](../../packages/human/src/generation/AutoMovieHumanTrunkGlutealCleft.ts) | `at` |
| [generation/AutoMovieHumanTrunkGroinWidth.ts](../../packages/human/src/generation/AutoMovieHumanTrunkGroinWidth.ts) | `width` |
| [generation/AutoMovieHumanTrunkGuides.ts](../../packages/human/src/generation/AutoMovieHumanTrunkGuides.ts) | `jet`, `sector` |
| [generation/AutoMovieHumanTrunkInguinalFold.ts](../../packages/human/src/generation/AutoMovieHumanTrunkInguinalFold.ts) | `softness`, `at` |
| [generation/AutoMovieHumanTrunkInterim.ts](../../packages/human/src/generation/AutoMovieHumanTrunkInterim.ts) | `upperSites`, `foldRadius` |
| [generation/AutoMovieHumanTrunkKeys.ts](../../packages/human/src/generation/AutoMovieHumanTrunkKeys.ts) | `heights`, `keys`, `column`, `sites` |
| [generation/AutoMovieHumanTrunkLandmarks.ts](../../packages/human/src/generation/AutoMovieHumanTrunkLandmarks.ts) | `at`, `glenohumeral`, `mirror`, `axisAt` |
| [generation/AutoMovieHumanTrunkLaws.ts](../../packages/human/src/generation/AutoMovieHumanTrunkLaws.ts) | `of` |
| [generation/AutoMovieHumanTrunkLegs.ts](../../packages/human/src/generation/AutoMovieHumanTrunkLegs.ts) | `pair`, `trial` |
| [generation/AutoMovieHumanTrunkMassPlacement.ts](../../packages/human/src/generation/AutoMovieHumanTrunkMassPlacement.ts) | `of` |
| [generation/AutoMovieHumanTrunkNeckSeat.ts](../../packages/human/src/generation/AutoMovieHumanTrunkNeckSeat.ts) | `read`, `lateral`, `layer` |
| [generation/AutoMovieHumanTrunkPaths.ts](../../packages/human/src/generation/AutoMovieHumanTrunkPaths.ts) | `taut`, `backNeckToWaist`, `point`, `sideNeckToBust`, `acrossBack`, `acrossFront` |
| [generation/AutoMovieHumanTrunkProfileBack.ts](../../packages/human/src/generation/AutoMovieHumanTrunkProfileBack.ts) | `create`, `apexes` |
| [generation/AutoMovieHumanTrunkProfileFront.ts](../../packages/human/src/generation/AutoMovieHumanTrunkProfileFront.ts) | `create` |
| [generation/AutoMovieHumanTrunkQuadrant.ts](../../packages/human/src/generation/AutoMovieHumanTrunkQuadrant.ts) | `quadrant`, `depth`, `square`, `base`, `fold`, `onQuadrant`, `onMidline`, `onWidest`, `arclength`, `phase`, `sector`, `between`, `reflect` |
| [generation/AutoMovieHumanTrunkReliefNet.ts](../../packages/human/src/generation/AutoMovieHumanTrunkReliefNet.ts) | `fromFeature`, `mirror` |
| [generation/AutoMovieHumanTrunkRing.ts](../../packages/human/src/generation/AutoMovieHumanTrunkRing.ts) | `speeds`, `controls` |
| [generation/AutoMovieHumanTrunkRows.ts](../../packages/human/src/generation/AutoMovieHumanTrunkRows.ts) | `stations` |
| [generation/AutoMovieHumanTrunkSectionFamily.ts](../../packages/human/src/generation/AutoMovieHumanTrunkSectionFamily.ts) | `define`, `at` |
| [generation/AutoMovieHumanTrunkShapes.ts](../../packages/human/src/generation/AutoMovieHumanTrunkShapes.ts) | `key` |
| [generation/AutoMovieHumanTrunkSolve.ts](../../packages/human/src/generation/AutoMovieHumanTrunkSolve.ts) | `bisect`, `prepareWindow`, `jet`, `quintic` |
| [generation/AutoMovieHumanTrunkSolver.ts](../../packages/human/src/generation/AutoMovieHumanTrunkSolver.ts) | `solve`, `converge`, `replay` |
| [generation/AutoMovieHumanTrunkTape.ts](../../packages/human/src/generation/AutoMovieHumanTrunkTape.ts) | `parent`, `solve` |
| [generation/AutoMovieHumanTrunkTapes.ts](../../packages/human/src/generation/AutoMovieHumanTrunkTapes.ts) | `points`, `hull`, `solve` |
| [generation/AutoMovieHumanTrunkViewPart.ts](../../packages/human/src/generation/AutoMovieHumanTrunkViewPart.ts) | `create`, `define` |
| [generation/AutoMovieHumanTrunkViews.ts](../../packages/human/src/generation/AutoMovieHumanTrunkViews.ts) | `of` |
| [generation/AutoMovieHumanUmbilicalProfile.ts](../../packages/human/src/generation/AutoMovieHumanUmbilicalProfile.ts) | `height` |
| [generation/AutoMovieHumanUmbilicus.ts](../../packages/human/src/generation/AutoMovieHumanUmbilicus.ts) | `feature`, `create` |
| [generation/AutoMovieHumanUpperArmCompartments.ts](../../packages/human/src/generation/AutoMovieHumanUpperArmCompartments.ts) | `end`, `piece` |
| [generation/AutoMovieHumanWalkPart.ts](../../packages/human/src/generation/AutoMovieHumanWalkPart.ts) | `create`, `source` |
| [generation/AutoMovieHumanWebColumns.ts](../../packages/human/src/generation/AutoMovieHumanWebColumns.ts) | `of` |
| [generation/AutoMovieHumanWebCrest.ts](../../packages/human/src/generation/AutoMovieHumanWebCrest.ts) | `of` |
| [generation/AutoMovieHumanWebCurve.ts](../../packages/human/src/generation/AutoMovieHumanWebCurve.ts) | `leaving`, `sampled` |
| [generation/AutoMovieHumanWebMesh.ts](../../packages/human/src/generation/AutoMovieHumanWebMesh.ts) | `of` |
| [generation/AutoMovieHumanWebSurface.ts](../../packages/human/src/generation/AutoMovieHumanWebSurface.ts) | `of` |
| [generation/AutoMovieHumanWristSpan.ts](../../packages/human/src/generation/AutoMovieHumanWristSpan.ts) | `end`, `piece` |
| [generation/f1/AutoMovieHumanF1EyeConstruction.ts](../../packages/human/src/generation/f1/AutoMovieHumanF1EyeConstruction.ts) | `cut`, `globes`, `chamberLandmarks` |
| [generation/f1/AutoMovieHumanF1EyelidPort.ts](../../packages/human/src/generation/f1/AutoMovieHumanF1EyelidPort.ts) | `band`, `attach` |
| [generation/f1/AutoMovieHumanF1NativeBuild.ts](../../packages/human/src/generation/f1/AutoMovieHumanF1NativeBuild.ts) | `create` |
| [generation/f1/AutoMovieHumanF1NativeRootContact.ts](../../packages/human/src/generation/f1/AutoMovieHumanF1NativeRootContact.ts) | `create` |
| [generation/f1/AutoMovieHumanF1NativeRoots.ts](../../packages/human/src/generation/f1/AutoMovieHumanF1NativeRoots.ts) | `create` |
| [generation/f1/AutoMovieHumanF1ThighSeparation.ts](../../packages/human/src/generation/f1/AutoMovieHumanF1ThighSeparation.ts) | `separate` |
| [generation/internal/AutoMovieHumanChainTopology.ts](../../packages/human/src/generation/internal/AutoMovieHumanChainTopology.ts) | `admit` |
| [generation/internal/AutoMovieHumanHipSupportPlacement.ts](../../packages/human/src/generation/internal/AutoMovieHumanHipSupportPlacement.ts) | `place` |
| [lofting/AutoMovieHumanChordArc.ts](../../packages/human/src/lofting/AutoMovieHumanChordArc.ts) | `jet`, `published` |
| [lofting/AutoMovieHumanGuidePublish.ts](../../packages/human/src/lofting/AutoMovieHumanGuidePublish.ts) | `publish` |
| [lofting/AutoMovieHumanLoftAperture.ts](../../packages/human/src/lofting/AutoMovieHumanLoftAperture.ts) | `evaluate`, `polyline`, `range`, `outline`, `signed`, `snap` |
| [lofting/AutoMovieHumanLoftMesh.ts](../../packages/human/src/lofting/AutoMovieHumanLoftMesh.ts) | `create`, `sampled`, `fans`, `group`, `split`, `vertices`, `position`, `band`, `zipper`, `cap`, `normals` |
| [lofting/AutoMovieHumanMonotoneCubic.ts](../../packages/human/src/lofting/AutoMovieHumanMonotoneCubic.ts) | `prepareInterpolate` |
| [lofting/AutoMovieHumanPolarSection.ts](../../packages/human/src/lofting/AutoMovieHumanPolarSection.ts) | `measure`, `radius`, `girth` |
| [lofting/AutoMovieHumanSeam.ts](../../packages/human/src/lofting/AutoMovieHumanSeam.ts) | `arc`, `publish`, `adopt`, `ribbon`, `square`, `reflect`, `measureArc`, `measure`, `violations`, `exact`, `defect`, `quintic`, `hermite` |
| [lofting/AutoMovieHumanSeamCarve.ts](../../packages/human/src/lofting/AutoMovieHumanSeamCarve.ts) | `dent`, `floor` |
| [lofting/AutoMovieHumanSeamKnot.ts](../../packages/human/src/lofting/AutoMovieHumanSeamKnot.ts) | `knot`, `controls`, `assemble` |
| [lofting/AutoMovieHumanSeamUnion.ts](../../packages/human/src/lofting/AutoMovieHumanSeamUnion.ts) | `bump`, `body`, `width` |
| [skeleton/AutoMovieHumanBindingInputs.ts](../../packages/human/src/skeleton/AutoMovieHumanBindingInputs.ts) | `derive`, `rings`, `samples` |
| [skeleton/AutoMovieHumanCanonicalBind.ts](../../packages/human/src/skeleton/AutoMovieHumanCanonicalBind.ts) | `of` |
| [skeleton/AutoMovieHumanCanonicalBody.ts](../../packages/human/src/skeleton/AutoMovieHumanCanonicalBody.ts) | `place` (C), `prepareDisplay` |
| [skeleton/AutoMovieHumanCanonicalProfile.ts](../../packages/human/src/skeleton/AutoMovieHumanCanonicalProfile.ts) | `build` |
| [skeleton/AutoMovieHumanCrotchBinding.ts](../../packages/human/src/skeleton/AutoMovieHumanCrotchBinding.ts) | `height`, `start`, `place`, `release` |
| [skeleton/AutoMovieHumanJointCentres.ts](../../packages/human/src/skeleton/AutoMovieHumanJointCentres.ts) | `derive` |
| [skeleton/AutoMovieHumanJointTransition.ts](../../packages/human/src/skeleton/AutoMovieHumanJointTransition.ts) | `measure`, `half` |
| [skeleton/AutoMovieHumanJointTurn.ts](../../packages/human/src/skeleton/AutoMovieHumanJointTurn.ts) | `derive` |
| [skeleton/AutoMovieHumanLimbCapsule.ts](../../packages/human/src/skeleton/AutoMovieHumanLimbCapsule.ts) | `girth`, `height`, `nearest`, `family`, `length`, `depth` |
| [skeleton/AutoMovieHumanNeutral.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutral.ts) | `frames`, `of`, `derive` |
| [skeleton/AutoMovieHumanNeutralAnkle.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutralAnkle.ts) | `derive` |
| [skeleton/AutoMovieHumanNeutralForearm.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutralForearm.ts) | `derive` |
| [skeleton/AutoMovieHumanNeutralHip.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutralHip.ts) | `derive` |
| [skeleton/AutoMovieHumanNeutralKnuckle.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutralKnuckle.ts) | `lines`, `derive` |
| [skeleton/AutoMovieHumanNeutralShoulder.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutralShoulder.ts) | `derive` |
| [skeleton/AutoMovieHumanNeutralThumbCmc.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutralThumbCmc.ts) | `line`, `derive` |
| [skeleton/AutoMovieHumanNeutralTurn.ts](../../packages/human/src/skeleton/AutoMovieHumanNeutralTurn.ts) | `body`, `dot`, `cross`, `length`, `perpendicular`, `arc`, `straighten`, `frame` |
| [skeleton/AutoMovieHumanPelvicShare.ts](../../packages/human/src/skeleton/AutoMovieHumanPelvicShare.ts) | `tilt`, `joint` |
| [skeleton/AutoMovieHumanPhysicalStandingPose.ts](../../packages/human/src/skeleton/AutoMovieHumanPhysicalStandingPose.ts) | `fit` |
| [skeleton/AutoMovieHumanPreparedKinematics.ts](../../packages/human/src/skeleton/AutoMovieHumanPreparedKinematics.ts) | `prepare` |
| [skeleton/AutoMovieHumanPreparedSkin.ts](../../packages/human/src/skeleton/AutoMovieHumanPreparedSkin.ts) | `prepare` |
| [skeleton/AutoMovieHumanRigControls.ts](../../packages/human/src/skeleton/AutoMovieHumanRigControls.ts) | `joint`, `isJoint`, `channel`, `isChannel`, `bounds`, `millimetreBounds`, `readApplied`, `chain`, `blend` |
| [skeleton/AutoMovieHumanSkeleton.ts](../../packages/human/src/skeleton/AutoMovieHumanSkeleton.ts) | `generate`, `prepare` |
| [skeleton/AutoMovieHumanSkeletonMath.ts](../../packages/human/src/skeleton/AutoMovieHumanSkeletonMath.ts) | `boneAxes`, `fromAxisAngle`, `multiply`, `rotate`, `add`, `sub`, `times`, `unit` |
| [skeleton/AutoMovieHumanSkinStep.ts](../../packages/human/src/skeleton/AutoMovieHumanSkinStep.ts) | `prepareRamp`, `slide`, `glide` |
