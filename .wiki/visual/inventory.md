# Capture inventory

Owner: `motion-visual`. Maps every public action template and primitive command to the capture cases of `packages/motions/src/executable/cases/` that play it, and records each case's capture state.

## Method

- Templates: every `export function|const` of the `AutoMovieMotion*` owners in the template folders (`sport play grappling striking firearm percussion reaction airborne climbing everyday daily handling carrying carrier dressing exercise floor locomotion touch expressive music tasks terrain`).
- A template counts as covered when a case file names `<Owner>.<name>` directly. A case that reaches a template through a variable or a scenario helper is missed by this rule; such rows are rechecked by reading the case before a case is written for them.
- Measured 2026-12-09 at `ccfb9d6cc1`: 262 templates, 99 covered, 163 without a direct case.

## Captures taken

| Round | Cases | Views | State |
| --- | --- | --- | --- |
| 1 (2026-12-09) | `gallery`, `bodies` | front, right, three-quarter (fitted ortho) | drawn, inspected: `polygon-man.md` |
| 1 (2026-12-09) | `walk` (f-small slow only) | fitted ortho | discarded: trail-fitted views shrink the walker below judgement; recaptured with `@follow` in round 2 |
| 2 (2026-12-09) | `walk-*-m-average`, `run-*-m-average`, `crouch`, `everyday-seat`, `floor`, `striking-kicks` | `right@focus=human.polygon@follow` and front, three-quarter | stopped unfinished at 22:47 (one batch per round; machine load ~97% from other workers); folded into § Next batch |
| 3 (CI, `campaign-capture` 48370042192 on `983fa57fc1`) | 57 motion cases: `bodies`, `crouch-*`, `dance-*`, `everyday-seat`, `exercise-*`, `floor-*`, `mat-*`, `run-*-m-average`, `striking-kicks-*` (14 bodies), `walk-*-m-average`; archetypes `rest-dog`, `rest-horse`, `seats`; every case's verdicts in two halves | as § Next batch | drawn; artifacts `capture-logs` and `capture-media`, downloaded to the gitignored `packages/motions/media/ci-48370042192/`. Left undrawn: `gallery`, whose CLI draw page got `504 (Outdated Optimize Dep)` from Vite and installed no draw function within 120 s (routed to scaffold-cli). Verdicts: 1,088 `FAIL` lines (452 and 636), each family routed to its owner in the dossier's Cross-owner requests; the stills' findings are in `archetype-findings.md` and `polygon-man.md` |

Lesson: a moving case needs follow views framed on the figure (`--views 'right@focus=human.polygon@follow,front@focus=human.polygon@follow,three-quarter@focus=human.polygon@follow'`). The harness's default fitted views share one camera over the whole trail, and plain `@follow` still fits the scene's props. A single-segment focus pattern matches any path name, so `human.polygon` frames only the figures.

## Templates without a direct capture case

| Folder | Templates |
| --- | --- |
| `airborne` | Aerial.canopyDescent, Aerial.jump, Aerial.salto, Aerial.land |
| `carrier` | Car.getIn, Carrier.supportTransfer, Carrier.pushCart, Carrier.push, MovingSupport.supportTransfer, MovingSupport.ride, VehicleCabin.drive, VehicleCabin.pilot, VehicleRiding.rollerSkate, VehicleRiding.unicycle, VehicleRiding.windsurf, VehicleRiding.kitesurf, VehicleRiding.waterSki, VehicleRiding.rideElephant, VehicleRiding.rideMechanicalBull, VehicleRiding.rideMotorcycle, VehicleRiding.rideScooter, VehicleRiding.rideSeated |
| `carrying` | Carrying.carry |
| `climbing` | LadderTreeClimb.dropFromBranch, LadderTreeClimb.climbLadderAccess, LadderTreeClimb.climbLadder, LadderTreeClimb.climbTree, Ledge.hang, Ledge.shimmy, Ledge.mantle, Ledge.climbUp, Ledge.dropDown |
| `dressing` | Dressing.fasten, Dressing.separatingZip, Wardrobe.dressHat, Wardrobe.dressGlasses, Wardrobe.dressHelmet, Wardrobe.placeOverHead, Wardrobe.thread, Wardrobe.dress, Wardrobe.wardrobe |
| `everyday` | Conversation.share, Expression.laugh, Expression.cry, Expression.vocalize, Expression.painClutch, Face.handToFace, Rest.rest |
| `exercise` | Apparatus.hold, Apparatus.swing, Apparatus.trampolineBounce, Apparatus.ropeSwing, Apparatus.ropeTraverse, Apparatus.monkeyTraverse, BalanceWalk.lineWalk, Bar.pullUp, Bar.hangingKneeRaise, Bar.dip, Bar.supportedKneeRaise, Drill.drill, Juggling.juggle, Mat.pushUp, Mat.plank, Mat.mountainClimber, Mat.crunch, Mat.sitUp, Mat.bicycleCrunch, Mat.lyingLegRaise, Mat.gluteBridge, Mat.russianTwist, Mat.birdDog, Workout.mountainPose, Workout.workout, Workout.floorHold, Workout.deadHang, Workout.hangRings |
| `expressive` | Expressive.fingerspell, Expressive.mimeWall, Expressive.coinVanishReveal |
| `firearm` | Firearm.present, Firearm.fire, Firearm.surrender |
| `grappling` | Hostage.disarm, Hostage.yieldWeapon, Hostage.hold, Hostage.held |
| `handling` | FingerActs.text, FingerActs.turnPage, FingerActs.dealCard, FingerActs.countMoney, Handling.pickUpCuts, Handling.putDownCuts, Handling.takeFromCarrier, Handling.drawFromCarrier, Handling.putDown, Handling.putDownAperture, Handling.fasten, Handling.play, Handling.harp, Handling.bring, HeldTool.write, HeldTool.workHeld, PropActs.release, PropActs.pushPull, SelectiveSetDown.stage, ToolUse.useTool |
| `locomotion` | Gait.stroll, Gait.hurry, Gait.trudge, Gait.swagger, Gait.jog, Gait.sprint, Gait.follow, Gait.escort, Gait.confront, Locomotion.travel, Locomotion.navigate, Locomotion.turnInPlace, Locomotion.sideShuffle, Locomotion.crouchWalk, Locomotion.routeWithStop |
| `music` | Music.conduct, Music.bowViolin |
| `percussion` | Percussion.cymbalStrike, Percussion.sideDrumStrike |
| `play` | Play.rockPaperScissors |
| `reaction` | Reaction.balanceRecovery, Reaction.flinch |
| `sport` | Aquatic.doubleScull, Aquatic.surfaceInPlace, Aquatic.treadWater, Aquatic.floating, Court.chestPass, Court.stageCatch, Court.holdsBall, Court.rimHand, Court.highHandContest, Darts.throwDart, Swimming.immersed, Swimming.butterfly, Throwing.throwObject, Throwing.strideThrow |
| `striking` | Fencing.guard, Fencing.cut, Fencing.thrust, Strike.stageBladeFootwork, Strike.enGarde, Strike.cut, Strike.lunge, Strike.parry, Strike.bind, Strike.riposte, Strike.taken, Strike.step, Strike.closeStrike, Strike.kick, Strike.footStrike |
| `tasks` | SurfaceTasks.wipe |
| `terrain` | Terrain.mediumWalk, Terrain.support, Terrain.scramble, Terrain.slideOff, Terrain.traverse |

## Templates with a direct capture case

| Template | Cases |
| --- | --- |
| Sport.athletics | athleticsCases |
| Sport.ballSport | ballSportCases |
| Sport.racket | racketCases |
| Throwing.throwBall | throwCases,throwVariationCases |
| Throwing.catchObject | throwCases |
| Grappling.clinch | grappleCases |
| Strike.guard | strikingScenarios,VariationStrikes |
| Strike.defend | strikingScenarios |
| Strike.knee | strikingScenarios |
| Strike.punch | strikingScenarios,VariationStrikes |
| Reaction.knockdown | reactionCases |
| Conversation.gaze | everydayConversationCases |
| Conversation.groupGaze | everydayConversationCases |
| Everyday.leanOn | everydayActionCases |
| Everyday.brace | everydayBraceCase |
| Everyday.kneel | crouchCases |
| Everyday.pointAt | everydayActionCases |
| Everyday.gesture | everydayGestureCases,motionDiversityCases,variationCases |
| Everyday.sit | everydayTypeCases |
| Everyday.typeText | everydayTypeCases |
| Everyday.swipeTouchscreen | everydayActionCases |
| Everyday.stand | affectionCases,everydayCases,everydayConversationCases,grappleCases,handlingCases,handoverCases,handshakeCases,householdActionCases,householdWorkCases,motionDiversityCases,standCases,toolCases,toolUtensilCases |
| Everyday.headTilt | everydayActionCases |
| Everyday.look | everydayCases,everydayConversationCases,motionDiversityCases |
| Everyday.shiftStandingWeight | everydayActionCases |
| Everyday.crouch | crouchCases |
| Expression.selfAction | selfCases |
| SeatedTransitions.sit | everydayActionCases,everydayPostureCases |
| SeatedTransitions.sitCarried | everydayActionCases |
| SeatedTransitions.rise | everydayPostureCases |
| SeatedTransitions.shift | everydayPostureCases |
| SeatedTransitions.crossAnkleOverKnee | everydayActionCases |
| SeatedTransitions.seatedHeelBounce | everydayActionCases |
| StandingTransitions.takeAKnee | everydayActionCases |
| StandingTransitions.kneelBriefly | everydayActionCases |
| StandingTransitions.kneelSit | everydayActionCases,householdWorkCases |
| StandingTransitions.squatSit | everydayActionCases |
| StandingTransitions.braceForImpact | everydayActionCases |
| StandingTransitions.stepOver | everydayPostureCases |
| Household.loadLaundry | householdActionCases |
| Household.washDish | householdActionCases |
| Household.chopOnBoard | householdActionCases |
| Household.takeMedicine | householdActionCases |
| Household.useInhaler | householdActionCases |
| Household.dropObject | householdActionCases |
| Exchange.handOver | handoverCases |
| Exchange.receive | handoverCases |
| Exchange.handshake | handshakeCases |
| Handling.pickUp | carryActionCases,dressCases,handlingCases,handoverCases,householdActionCases,householdWorkCases,toolCases,toolUtensilCases |
| Handling.putDownPlaying | handlingCases |
| Carrying.carryBox | carryActionCases |
| Carrying.carryTray | carryActionCases |
| Stretching.stretch | stretchCases |
| Workout.dance | danceCases (bounce, sway, stepTouch, boxStep: verdicts pass 2026-12-10 00:39) |
| Workout.exercise | exerciseCases |
| Mat.pushUp (5 variants), Mat.sidePlank | matCases (e206370044; slip FAIL 46–60 mm in every set, filed to motion-everyday 2026-12-10) |
| Floor.crawlDown | floorActionCases |
| Floor.crawl | floorCases |
| Floor.bearCrawl | floorActionCases |
| Floor.inchworm | floorActionCases |
| Floor.lieDown | floorActionCases,floorCases,householdWorkCases |
| Floor.lieStill | floorActionCases |
| Floor.sitOnFloor | floorActionCases |
| Floor.sitCrossLegged | floorActionCases |
| Floor.sitSideways | floorActionCases |
| Floor.forwardRoll | floorActionCases |
| Floor.backwardRoll | floorActionCases |
| Floor.getUp | floorActionCases |
| Floor.roll | floorActionCases |
| Floor.crabWalk | floorActionCases |
| Floor.lieOnSurface | floorActionCases |
| Gait.run | locomotionCase |
| Gait.approach | everydayCases |
| Gait.walk | handlingCases,jumpCases,locomotionCase,motionDiversityCases |
| Jumping.jump | jumpCases |
| Touch.touch | affectionCases,selfCases |
| Touch.kiss | affectionCases |
| Touch.highFive | affectionCases |
| Tasks.holdInfant | householdWorkCases |
| Tasks.paintStroke | householdWorkCases |
| Tasks.hoeBed | householdWorkCases |
| Tasks.setBrick | householdWorkCases |
| Tasks.carryWorkLoad | householdWorkCases |
| Tasks.workUnderCar | householdWorkCases |
| Tasks.wrapBandage | householdWorkCases |
| Tasks.sewStitch | householdWorkCases |
| Tasks.knitStitch | householdWorkCases |
| Tasks.cprReach | householdWorkCases |
| Tasks.cprChestResponse | householdWorkCases |
| UtensilTasks.snip | toolUtensilCases |
| UtensilTasks.pinchChopsticks | toolUtensilCases |
| UtensilTasks.cutWithKnifeAndFork | toolUtensilCases |
| UtensilTasks.sweep | toolUtensilCases |
| UtensilTasks.mop | toolUtensilCases |
| UtensilTasks.vacuum | toolUtensilCases |
| UtensilTasks.openJar | toolUtensilCases |
| UtensilTasks.openBottle | toolUtensilCases |
| UtensilTasks.wrenchTurn | toolUtensilCases |
| UtensilTasks.drill | toolUtensilCases |
| Terrain.climbStairs | stairsCases |

## Primitives

- Primitives: every `export function|const` of the `AutoMovieMotion*` owners in `authoring/`, `legged/` and `entity/`. Measured 2026-12-09 at `5d8a0f2dc8`: 528 commands.
- No capture case names a primitive directly; cases play templates. A primitive counts as reached when a template module outside those three folders names `<Owner>.<name>` (non-test sources): 323 reached, 205 not.
- An unreached primitive is reachable only by a production's own authoring. Its capture is the template that wraps it, or a primitive case written for it. Helper members such as `along`, constants and defaults are counted here too, so 205 is an upper bound.
- Capture rule: a template still lacking a direct case, and a primitive lacking a reaching template, are drawn through the round batch below once a case plays them. Writing cases for them follows the visual audit of the cases that exist, so the cases come from inspected defects rather than from the count.

| Owner | Unreached | Commands not named by any template |
| --- | --- | --- |
| `AutoMovieMotionAircraft` | 2 | along, flight |
| `AutoMovieMotionBird` | 3 | bindWings, flight, walk |
| `AutoMovieMotionCrab` | 2 | alternatingTetrapod, metachronal |
| `AutoMovieMotionFixture` | 7 | conveyor, elevator, hammock, pogo, seesaw, swing, turntable |
| `AutoMovieMotionFlock` | 4 | birds, plan, school, swarm |
| `AutoMovieMotionFrog` | 1 | hop |
| `AutoMovieMotionHumanBalance` | 3 | poise, prepareCentre, prepareSupport |
| `AutoMovieMotionHumanBase` | 15 | coast, kneelDown, lap, lower, measureClimb, measureKneel, measureRise, measureSit, measureSwing, nestle, ropeTranslation, seat, settle, slide, tumble |
| `AutoMovieMotionHumanBend` | 4 | ARMS, preparePlacedElbows, prepareSolveKeys, prepareTurn |
| `AutoMovieMotionHumanClearance` | 2 | ROUNDS, prepareOpeningEnvelope |
| `AutoMovieMotionHumanContactFreedom` | 3 | prepareMirror, residualAxes, turnAxis |
| `AutoMovieMotionHumanCustody` | 10 | bend, demands, depth, mass, measureJuggle, pace, prepareWristAttachment, strike, tool, toss |
| `AutoMovieMotionHumanCut` | 2 | phase, row |
| `AutoMovieMotionHumanDefaults` | 1 | override |
| `AutoMovieMotionHumanDominance` | 1 | stance |
| `AutoMovieMotionHumanDuck` | 3 | BOW, prepareBowed, prepareDepth |
| `AutoMovieMotionHumanFlight` | 13 | arrest, fall, impact, landOnMat, leap, measureFall, measureLeap, measureTether, prepareDive, prepareFeetFirstWaterEntry, prepareWaterEntry, supportOneFoot, tether |
| `AutoMovieMotionHumanFoot` | 1 | slide |
| `AutoMovieMotionHumanForce` | 7 | broken, direction, enter, impulse, prepareDrawn, resisted, unbalance |
| `AutoMovieMotionHumanFrame` | 10 | beyond, binding, doorway, formation, heading, prepareBoardEdge, prepareHit, prepareOnTop, prepareUnder, wall |
| `AutoMovieMotionHumanGrip` | 3 | duration, freedom, soft |
| `AutoMovieMotionHumanGroup` | 8 | applause, create, crowd, manoeuvre, performers, queue, station, wave |
| `AutoMovieMotionHumanHandFrame` | 1 | prepareAt |
| `AutoMovieMotionHumanHand` | 2 | facing, measureType |
| `AutoMovieMotionHumanLimits` | 1 | limit |
| `AutoMovieMotionHumanLook` | 3 | aim, prepareMeasure, share |
| `AutoMovieMotionHumanMeeting` | 2 | cue, mesh |
| `AutoMovieMotionHumanPose` | 10 | LYING, RISING, angles, exercise, fit, prepareCarry, prepareHips, prepareLower, prepareRest, trajectory |
| `AutoMovieMotionHumanReach` | 2 | measureOverHead, measureThreadOpening |
| `AutoMovieMotionHumanRepeat` | 1 | start |
| `AutoMovieMotionHumanSecondary` | 2 | affect, breath |
| `AutoMovieMotionHumanSlot` | 1 | frame |
| `AutoMovieMotionHumanStep` | 5 | chest, cuts, measureLocomote, slip, yields |
| `AutoMovieMotionHumanTool` | 2 | cycles, twoHanded |
| `AutoMovieMotionHumanTrunk` | 2 | bow, lateralReach |
| `AutoMovieMotionHumanVariation` | 5 | FREE, POINT, STROKES, between, choice |
| `AutoMovieMotionHumanWeapon` | 1 | feint |
| `AutoMovieMotionInvertebrate` | 5 | insectTripod, insectWings, myriapodTravel, spiderTetrapod, wormUndulation |
| `AutoMovieMotionLegged` | 2 | imprint, plan |
| `AutoMovieMotionMachine` | 7 | clock, crane, crankSlider, drawbridge, ferrisWheel, pickAndPlace, stroke |
| `AutoMovieMotionProp` | 19 | articulate, bake, flutter, flutterInWind, fracture, fractureFall, fractureSeparate, fractureSettle, goals, hang, pocketed, roll, sheathe, slide, spinDown, toppled, vegetation, vegetationPose, vegetationSiblingPose |
| `AutoMovieMotionQuadruped` | 4 | attend, shake, sit, stand |
| `AutoMovieMotionRail` | 3 | cableCar, train, tram |
| `AutoMovieMotionRotorcraft` | 2 | autorotate, flight |
| `AutoMovieMotionSail` | 4 | plane, prepareWake, steady, turn |
| `AutoMovieMotionSpacecraft` | 6 | dock, land, launch, orbit, orbitFromState, slew |
| `AutoMovieMotionTraffic` | 1 | street |
| `AutoMovieMotionVehicle` | 5 | drift, drive, handbrakeTurn, imprint, skid |
| `AutoMovieMotionWave` | 2 | ocean, spray |

## Next batch

One consolidated capture per development round, drawn in CI by `campaign-capture` (tests-ci's workflow) because the local machine is saturated. Round 3 drew items 2 to 4 below and left out `gallery`; 8c08d7051a fixed the cause of that undrawn case, and tests-ci's c1445bd7a1 added the nine #5028 subjects to the workflow. Round 4 is `campaign-capture` 48434399085, on `1a50d7719b`. It started 2026-12-10 08:51 KST and finished 12:14 KST, with every step passing:

- the gallery and bodies (before the ring corrections);
- the motion cases;
- the rest animals, the seats and the nine #5028 entity archetypes;
- both halves of the verdicts.

Its artifacts `capture-media` (124 MB) and `capture-logs` are uploaded, but they were not downloaded or inspected before user order 11.

Newer pushes cancelled 48452217884, 48455450285 and 48465049745. At 13:05, 48459747998 (`4b6594ed8b`) was running and 48467885889 (`2997f68d93`) was pending. Item 1's ring corrections (#5031) have not landed.

1. After motion-core lands the ring corrections of `polygon-man.md`: `gallery`, `bodies` in `front`, `side`, `threeQuarter`.
2. Motion: `walk`/`run` `*-m-average`, `crouch*`, `everyday-seat*`, `floor*`, `striking*` in `right`, `front` and `three-quarter` with `@focus=human.polygon@follow`, `--backend software`.
3. Archetypes: `rest-dog`, `rest-horse`, `seats`, and the #5028 subjects `bird`, `snake`, `fish`, `aircraft`, `helicopter`, `insect`, `flower`, `grass`, `shrub` (`pnpm --dir packages/archetypes capture --subject <name>`). The breakage subjects `fracture-beer-bottle` and `fracture-wall-breach` are not in the workflow, so motion-visual draws them locally under a machine-lock slot. The 12:57 local batch was stopped at 13:01 under user order 11, before either subject drew; the next one runs on the 64 GB device (`motion-visual-handover.md`).
4. Verdicts: the whole harness with `--verdicts` and no browser (#4861, #4991).

Cost (mission 5): since `fcb5edfdf2` every case prints `built in <s> s, heap <MiB> MiB` and `cells drawn in <s> s`, so the batch's log is the capture-infrastructure cost table.

The artifacts are read cell by cell; findings land in `polygon-man.md` § Motion findings and `archetype-findings.md`.
