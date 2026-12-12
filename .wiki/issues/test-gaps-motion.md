# Motion member review

The [test inventory](test-gaps.md) defines the priorities, expected checks and limits for `eb42b712d1`. These 289 members in 84 files have no qualified unit reference in that scan. Trace the named member through helpers, registries and parameter tables before adding a case. Record an existing assertion or add a discriminating one at the owner.

A suffix gives the first alternate reference found in this order. H points to integration or SDK fixtures, S to an internal test helper and C to a Motion capture case. An unmarked name has no matching alternate reference in those searches. A reference alone says nothing about execution or the assertion.

| Area | Members | Unit references | Direct unit calls | Host references | Capture references |
| --- | ---: | ---: | ---: | ---: | ---: |
| motions/affordance | 2 | 1 | 1 | 0 | 1 |
| motions/airborne | 5 | 5 | 4 | 0 | 3 |
| motions/audit | 29 | 27 | 27 | 2 | 1 |
| motions/authoring | 443 | 305 | 302 | 7 | 2 |
| motions/body | 9 | 2 | 2 | 1 | 1 |
| motions/carrier | 22 | 20 | 18 | 0 | 0 |
| motions/carrying | 5 | 4 | 3 | 0 | 2 |
| motions/chain | 2 | 2 | 2 | 2 | 2 |
| motions/climbing | 9 | 9 | 7 | 0 | 0 |
| motions/daily | 6 | 6 | 6 | 0 | 6 |
| motions/dressing | 17 | 13 | 11 | 0 | 0 |
| motions/entity | 74 | 17 | 17 | 0 | 0 |
| motions/everyday | 53 | 42 | 41 | 2 | 29 |
| motions/exercise | 43 | 43 | 43 | 0 | 6 |
| motions/expressive | 3 | 3 | 3 | 0 | 0 |
| motions/firearm | 5 | 5 | 5 | 0 | 0 |
| motions/floor | 17 | 14 | 9 | 0 | 15 |
| motions/grappling | 11 | 11 | 11 | 0 | 6 |
| motions/handling | 25 | 20 | 18 | 1 | 6 |
| motions/law | 1 | 0 | 0 | 0 | 0 |
| motions/legged | 16 | 3 | 3 | 0 | 0 |
| motions/locomotion | 22 | 14 | 11 | 1 | 4 |
| motions/music | 2 | 2 | 2 | 0 | 0 |
| motions/percussion | 2 | 2 | 2 | 0 | 0 |
| motions/perform | 28 | 21 | 21 | 3 | 2 |
| motions/play | 1 | 1 | 1 | 0 | 0 |
| motions/posture | 3 | 1 | 1 | 0 | 0 |
| motions/reaction | 18 | 18 | 14 | 0 | 10 |
| motions/scene | 6 | 6 | 6 | 0 | 0 |
| motions/sport | 40 | 35 | 30 | 0 | 11 |
| motions/striking | 68 | 59 | 17 | 0 | 11 |
| motions/tasks | 27 | 25 | 25 | 0 | 22 |
| motions/terrain | 6 | 5 | 5 | 0 | 1 |
| motions/touch | 19 | 9 | 7 | 0 | 3 |

## motions

| Source under `packages/motions/src` | Members to trace |
| --- | --- |
| [affordance/AutoMovieMotionHumanAffordance.ts](../../packages/motions/src/affordance/AutoMovieMotionHumanAffordance.ts) | `openDoor` |
| [audit/AutoMovieMotionHumanVerdictInspection.ts](../../packages/motions/src/audit/AutoMovieMotionHumanVerdictInspection.ts) | `read` |
| [audit/AutoMovieMotionHumanVerdicts.ts](../../packages/motions/src/audit/AutoMovieMotionHumanVerdicts.ts) | `airborne` |
| [authoring/AutoMovieMotionHumanAuthoring.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanAuthoring.ts) | `prepare` |
| [authoring/AutoMovieMotionHumanBase.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanBase.ts) | `fitSeatHeight`, `requireStationarySeatAndFeet`, `prepareKneelTransition`, `standEntry`, `requireStanding`, `lieOn`, `roll`, `crawl`, `crabCycles`, `crabWalk`, `prepareCrabWalk`, `floorRiseEntry`, `getUp`, `prepareSwing` |
| [authoring/AutoMovieMotionHumanBend.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanBend.ts) | `preparePlacedElbows`, `crossed`, `prepareSolve`, `prepareSolveKeys`, `prepareSolveAt`, `prepareLevel`, `prepareForearmLevel`, `prepareStrain`, `strainOf`, `hanging` |
| [authoring/AutoMovieMotionHumanClearance.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanClearance.ts) | `prepareCrownOpening`, `prepareOpeningEnvelope` |
| [authoring/AutoMovieMotionHumanCustody.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanCustody.ts) | `preparePalmGrip`, `wristLaunchDirection`, `rigidSphere`, `wristRelease`, `prepareElevationAim`, `preparePutDown`, `preparePutDownAperture`, `prepareSelectivePlacement`, `haulLean`, `press`, `mount`, `loose`, `demands` |
| [authoring/AutoMovieMotionHumanCut.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanCut.ts) | `row` |
| [authoring/AutoMovieMotionHumanDominance.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanDominance.ts) | `other` |
| [authoring/AutoMovieMotionHumanEntry.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanEntry.ts) | `base`, `planted`, `support`, `holding`, `held`, `free`, `partner` |
| [authoring/AutoMovieMotionHumanFlight.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanFlight.ts) | `velocityFromPush`, `prepareFall` |
| [authoring/AutoMovieMotionHumanFoot.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanFoot.ts) | `pattern`, `prepareDisplayedSockets`, `attitude`, `keep` |
| [authoring/AutoMovieMotionHumanForce.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanForce.ts) | `unbalance`, `enter`, `pivot` |
| [authoring/AutoMovieMotionHumanFrame.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanFrame.ts) | `affordanceDistance`, `verifyHandContact`, `distance`, `armOffset`, `relativePoint`, `affords`, `surfacePatch`, `formation`, `prepareDistance`, `prepareLevel`, `prepareUnder`, `prepareFace`, `prepareHit`, `of` (H), `doorway`, `prepareOnTop`, `binding`, `prepareBinding`, `prepareBoardEdge`, `bar`, `wall`, `beyond` |
| [authoring/AutoMovieMotionHumanGrip.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanGrip.ts) | `handBack`, `preparePickUp`, `together`, `measureSlide`, `driveTool` |
| [authoring/AutoMovieMotionHumanGroup.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanGroup.ts) | `assistedTransferBody`, `borne`, `bearing`, `manoeuvre`, `wave` |
| [authoring/AutoMovieMotionHumanGuard.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanGuard.ts) | `prepareStep`, `yaw`, `opponent`, `delivery`, `advance` |
| [authoring/AutoMovieMotionHumanHand.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanHand.ts) | `prepareTyping`, `separatingZip`, `preparePressWrist`, `preparePressShape` |
| [authoring/AutoMovieMotionHumanInstrumentStroke.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanInstrumentStroke.ts) | `beatFigure`, `bowHair`, `stickStroke` |
| [authoring/AutoMovieMotionHumanIntercept.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanIntercept.ts) | `takeGloved`, `prepareSingle` |
| [authoring/AutoMovieMotionHumanLimits.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanLimits.ts) | `limit` |
| [authoring/AutoMovieMotionHumanLook.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanLook.ts) | `orienting`, `groupGlances` |
| [authoring/AutoMovieMotionHumanPhases.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanPhases.ts) | `sequence`, `partition`, `fit`, `span`, `repeat`, `beatSequence` |
| [authoring/AutoMovieMotionHumanPose.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanPose.ts) | `prepareLower`, `prepareCarry`, `trajectory`, `keysResult`, `fit` |
| [authoring/AutoMovieMotionHumanReach.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanReach.ts) | `trajectory`, `prepareFaceTask`, `measureThreadOpening`, `prepareArm`, `both`, `side` |
| [authoring/AutoMovieMotionHumanRepeat.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanRepeat.ts) | `jointOrbit` |
| [authoring/AutoMovieMotionHumanSecondary.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanSecondary.ts) | `follow` |
| [authoring/AutoMovieMotionHumanSlot.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanSlot.ts) | `claim`, `frame` |
| [authoring/AutoMovieMotionHumanStep.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanStep.ts) | `gap`, `cuts`, `yields`, `chest`, `approach` |
| [authoring/AutoMovieMotionHumanTrunk.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanTrunk.ts) | `pitchKey`, `prepareRemainingFlexion`, `lateralReach` |
| [authoring/AutoMovieMotionHumanVariation.ts](../../packages/motions/src/authoring/AutoMovieMotionHumanVariation.ts) | `between`, `choice` |
| [body/AutoMovieMotionHumanBody.ts](../../packages/motions/src/body/AutoMovieMotionHumanBody.ts) | `createResult` |
| [body/AutoMovieMotionHumanMeasure.ts](../../packages/motions/src/body/AutoMovieMotionHumanMeasure.ts) | `arm`, `leg`, `prepareJoint`, `prepareFloor` |
| [body/AutoMovieMotionHumanSide.ts](../../packages/motions/src/body/AutoMovieMotionHumanSide.ts) | `other`, `sign` |
| [carrier/AutoMovieMotionHumanCarrier.ts](../../packages/motions/src/carrier/AutoMovieMotionHumanCarrier.ts) | `holdHandles` |
| [carrier/AutoMovieMotionHumanVehicleRiding.ts](../../packages/motions/src/carrier/AutoMovieMotionHumanVehicleRiding.ts) | `bikeTransfer` |
| [carrying/AutoMovieMotionHumanCarrying.ts](../../packages/motions/src/carrying/AutoMovieMotionHumanCarrying.ts) | `carry` |
| [dressing/AutoMovieMotionHumanWardrobe.ts](../../packages/motions/src/dressing/AutoMovieMotionHumanWardrobe.ts) | `bindPartner`, `coatPartner`, `dressPartner`, `presentHand` |
| [entity/AutoMovieMotionAircraft.ts](../../packages/motions/src/entity/AutoMovieMotionAircraft.ts) | `along` |
| [entity/AutoMovieMotionBird.ts](../../packages/motions/src/entity/AutoMovieMotionBird.ts) | `bindWings` |
| [entity/AutoMovieMotionCloth.ts](../../packages/motions/src/entity/AutoMovieMotionCloth.ts) | `capsuleExchange` (S) |
| [entity/AutoMovieMotionFixture.ts](../../packages/motions/src/entity/AutoMovieMotionFixture.ts) | `hammock`, `pogo`, `conveyor`, `swing`, `seesaw`, `turntable` |
| [entity/AutoMovieMotionFlock.ts](../../packages/motions/src/entity/AutoMovieMotionFlock.ts) | `plan`, `birds`, `school` |
| [entity/AutoMovieMotionJellyfish.ts](../../packages/motions/src/entity/AutoMovieMotionJellyfish.ts) | `pulse` |
| [entity/AutoMovieMotionMachine.ts](../../packages/motions/src/entity/AutoMovieMotionMachine.ts) | `stroke`, `drawbridge`, `crankSlider`, `ferrisWheel`, `clock`, `pickAndPlace`, `crane` |
| [entity/AutoMovieMotionProp.ts](../../packages/motions/src/entity/AutoMovieMotionProp.ts) | `fracture`, `fractureFall`, `fractureSeparate`, `fractureSettle`, `roll`, `slide`, `spinDown`, `flutter`, `flutterInWind`, `bake`, `toppled`, `pocketed`, `goals`, `hang` |
| [entity/AutoMovieMotionRail.ts](../../packages/motions/src/entity/AutoMovieMotionRail.ts) | `train`, `tram`, `cableCar` |
| [entity/AutoMovieMotionRotorcraft.ts](../../packages/motions/src/entity/AutoMovieMotionRotorcraft.ts) | `flight` |
| [entity/AutoMovieMotionSail.ts](../../packages/motions/src/entity/AutoMovieMotionSail.ts) | `steady`, `turn`, `plane`, `prepareWake` |
| [entity/AutoMovieMotionSpacecraft.ts](../../packages/motions/src/entity/AutoMovieMotionSpacecraft.ts) | `orbit`, `orbitFromState`, `launch`, `land`, `slew`, `dock` |
| [entity/AutoMovieMotionSquid.ts](../../packages/motions/src/entity/AutoMovieMotionSquid.ts) | `jet` |
| [entity/AutoMovieMotionTraffic.ts](../../packages/motions/src/entity/AutoMovieMotionTraffic.ts) | `street` |
| [entity/AutoMovieMotionVehicle.ts](../../packages/motions/src/entity/AutoMovieMotionVehicle.ts) | `drift`, `skid`, `handbrakeTurn`, `imprint`, `tow` |
| [entity/AutoMovieMotionWave.ts](../../packages/motions/src/entity/AutoMovieMotionWave.ts) | `ocean`, `spray` |
| [everyday/AutoMovieMotionHumanEveryday.ts](../../packages/motions/src/everyday/AutoMovieMotionHumanEveryday.ts) | `pointAt` (C), `typeText` (C), `swipeTouchscreen` (C), `shiftStandingWeight` (C) |
| [everyday/AutoMovieMotionHumanFace.ts](../../packages/motions/src/everyday/AutoMovieMotionHumanFace.ts) | `checkWatch`, `rubEyes` |
| [everyday/AutoMovieMotionHumanRest.ts](../../packages/motions/src/everyday/AutoMovieMotionHumanRest.ts) | `rest` |
| [everyday/AutoMovieMotionHumanStandingTransitions.ts](../../packages/motions/src/everyday/AutoMovieMotionHumanStandingTransitions.ts) | `takeAKnee` (C), `kneelSit` (C), `squatSit` (C), `stepOver` (C) |
| [floor/AutoMovieMotionHumanFloor.ts](../../packages/motions/src/floor/AutoMovieMotionHumanFloor.ts) | `logRoll`, `turnOver`, `roll` (C) |
| [handling/AutoMovieMotionHumanFingerActs.ts](../../packages/motions/src/handling/AutoMovieMotionHumanFingerActs.ts) | `dealCard`, `countMoney` |
| [handling/AutoMovieMotionHumanHandling.ts](../../packages/motions/src/handling/AutoMovieMotionHumanHandling.ts) | `pour`, `fasten` |
| [handling/AutoMovieMotionHumanPropActs.ts](../../packages/motions/src/handling/AutoMovieMotionHumanPropActs.ts) | `release` |
| [law/AutoMovieMotionHumanActionRow.ts](../../packages/motions/src/law/AutoMovieMotionHumanActionRow.ts) | `of` |
| [legged/AutoMovieMotionCrab.ts](../../packages/motions/src/legged/AutoMovieMotionCrab.ts) | `alternatingTetrapod`, `metachronal` |
| [legged/AutoMovieMotionFrog.ts](../../packages/motions/src/legged/AutoMovieMotionFrog.ts) | `hop` |
| [legged/AutoMovieMotionInvertebrate.ts](../../packages/motions/src/legged/AutoMovieMotionInvertebrate.ts) | `insectTripod`, `spiderTetrapod`, `myriapodTravel`, `insectWings`, `wormUndulation` |
| [legged/AutoMovieMotionLegged.ts](../../packages/motions/src/legged/AutoMovieMotionLegged.ts) | `imprint` |
| [legged/AutoMovieMotionQuadruped.ts](../../packages/motions/src/legged/AutoMovieMotionQuadruped.ts) | `sit`, `stand`, `attend`, `shake` |
| [locomotion/AutoMovieMotionHumanGait.ts](../../packages/motions/src/locomotion/AutoMovieMotionHumanGait.ts) | `stroll`, `hurry`, `trudge`, `swagger`, `jog`, `follow`, `escort`, `confront` |
| [perform/AutoMovieMotionHumanContinuation.ts](../../packages/motions/src/perform/AutoMovieMotionHumanContinuation.ts) | `compile` |
| [perform/AutoMovieMotionHumanCue.ts](../../packages/motions/src/perform/AutoMovieMotionHumanCue.ts) | `orders`, `instants`, `dialogue` |
| [perform/AutoMovieMotionHumanObject.ts](../../packages/motions/src/perform/AutoMovieMotionHumanObject.ts) | `prepareClosure`, `prepareBlocking`, `site` |
| [posture/AutoMovieMotionHumanPosture.ts](../../packages/motions/src/posture/AutoMovieMotionHumanPosture.ts) | `prepareColliderPlacement`, `prepareColliderDistance` |
| [sport/AutoMovieMotionHumanAquatic.ts](../../packages/motions/src/sport/AutoMovieMotionHumanAquatic.ts) | `swim` |
| [sport/AutoMovieMotionHumanCourt.ts](../../packages/motions/src/sport/AutoMovieMotionHumanCourt.ts) | `holdsBall`, `rimHand` |
| [sport/AutoMovieMotionHumanSport.ts](../../packages/motions/src/sport/AutoMovieMotionHumanSport.ts) | `ballSport` (C) |
| [sport/AutoMovieMotionHumanThrowing.ts](../../packages/motions/src/sport/AutoMovieMotionHumanThrowing.ts) | `pass` |
| [striking/AutoMovieMotionHumanStageFight.ts](../../packages/motions/src/striking/AutoMovieMotionHumanStageFight.ts) | `stageProp` |
| [striking/AutoMovieMotionHumanStrike.ts](../../packages/motions/src/striking/AutoMovieMotionHumanStrike.ts) | `stageBladeFootwork`, `enGarde`, `cut`, `lunge`, `parry`, `bind`, `riposte`, `taken` |
| [tasks/AutoMovieMotionHumanSurfaceTasks.ts](../../packages/motions/src/tasks/AutoMovieMotionHumanSurfaceTasks.ts) | `wipe` |
| [tasks/AutoMovieMotionHumanTasks.ts](../../packages/motions/src/tasks/AutoMovieMotionHumanTasks.ts) | `holdInfant` (C) |
| [terrain/AutoMovieMotionHumanTerrain.ts](../../packages/motions/src/terrain/AutoMovieMotionHumanTerrain.ts) | `climbStairs` (C) |
| [touch/AutoMovieMotionHumanSocial.ts](../../packages/motions/src/touch/AutoMovieMotionHumanSocial.ts) | `whisper`, `cheekKiss`, `foreheadKiss`, `shoulderPat`, `comfort`, `fistBump`, `lowFive`, `pinkyPromise`, `firmPress`, `flickOff` |
