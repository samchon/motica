# IAutoMovieResult refactor handoff

The maintainer requested a handoff and worker shutdown while the first implementation of #5117 was still in progress on draft PR #5016. Resume on an explicit continuation request. The campaign baseline is `38ba9a78bb`. This session resumed from `55b2884d1a` and preserved the interrupted checkout. [Issue #5117](https://github.com/samchon/automovie/issues/5117) · [PR #5016](https://github.com/samchon/automovie/pull/5016) · [Previous handoff](https://github.com/samchon/automovie/pull/5016#pullrequestreview-6299853489)

## Checkout at the pause

At 2026-12-12 05:28:33 KST, local HEAD, the branch tracking ref and the PR product head agreed at `f6b2c3381cef3d79af67f34eb15c2143acd4a30e`, 233 commits after the resume point. The index was empty. 120 product paths remained in the working tree, including the untracked guard-prefix interface. The documentation commit follows this source cut. `git diff --check` passed at the snapshot.

Use `D:\github\samchon\automovie@performance` on `campaign/performance`. The published product checkpoints and the uncommitted source belong together. Preserve the working tree when handing off paths or resuming on this machine. A remote checkout has the commits and this document. The path inventory below identifies the local edits it still needs.

The independent audit counted 1,108 direct Motion abort calls at the resume baseline. At 05:27:58 KST the product commit had 247 matching lines in 172 files, and the working tree had 217 in 153 files. The search covers direct `throw createHumanMotionAbort(s)(` calls in Motion production source, excluding tests and executables. It includes retained invariants and misses indirect throws. Trace the remaining sites against the local `.wiki/throw-inventory-motion.md` and `.wiki/throw-inventory-engine-consumers.md`.

## Remaining first implementation

| Previous owner | Published source anchors | Resume here |
| --- | --- | --- |
| Shared Motion | `f64235c871` Frame lookups, vehicle crown admission, kick support and shared carry registration. `ce9fa7aa73` soft body and fracture, `8741bc630f` stance and arm outputs, `71db411ae7` prop-flight reading, `fdc2663200` Gesture, `f3b1a08a4f` Force. | Complete `poseExercise` via `poseKeysResult`, Trunk lean in `stretch.ts`, workout and pose fixtures, and Balance calls in Everyday crouch and weight shift, Tasks balanced and Pull. Route checked driven props through action placement, verification, limb swivel and performance state. Finish checked rope line in stunt fall and surface centre. Suppress capture-time effects when an admitted flight prefix never reaches the catch. Review dirty vehicle, posture, reaction, task and other result readers together. |
| Ground, Step and assisted transitions | `68ee9353f5` assisted role, load, coupling and shared brace, `a80915764c` Floor, `955c2d94fb` raised-surface sampling, `272255767d` stand, seat and Coast. | The seven-file Nestle and Standoff draft includes Base, tests, approach producers and walk placement. Reconcile the coincident approach case with the gap check. Ladder geometry, facing, toes, rung and clock admission, retained support on descent, and tree route binding, entered branch, limb read and branch load still use raw paths. `planLadderAccess` already returns a result. Preserve the last admitted stance and suppress exit/completion output after a refused load. |
| Jump, Water, Body and Foot | `c4c54870a6` Jump, `c142f4aa07` Flight, `4de1ae7733` Gymnastics, `6e65ba389e` Swim, `9eb7a21521` Body and Foot, `502cf7848c` support contacts, `b319ed633b` Rope Course and Traverse. | Warp masks, windows, effector/root placement, fitted keys and their fixtures are dirty. Clearance Crown and facade edits are also dirty. Finish lazy entity and profile binding, per-time subject reads, missing measuring colliders and infeasible Keep constraints. Preserve admitted query rows. Adapt the Reach keeper and the Reach and Trunk fixture callers. Exchange was adapted in `2266715b34`. |
| Trace, instruments and reference frames | `882ac14616` Trace and utensils, `2afebec87e` instruments and conducting, `2ec3b1f8ec` reference graph, `cc0d397c79` ray, aim and pole inputs, `cb00d5f05a` fixed-arm solids. | Confirm that the committed fixed-arm solid is built on first certification demand and reused by its consumers. Runtime proof and a cost comparison remain open. Reconcile checked Frame/Reaction, Custody Bend, Touch and the remaining explicit locals in `prepareWornFrameTarget.ts:36` and `prepareHumanLapFrame.test.ts:92`. |
| Grip, custody and object work | `64ff0c515c` Hand and custody, `3bf57fb453` Object, `e9c3b48bf8` fastening, `8febd306c7` Engine articulation, `2266715b34` Object cord and span, `2afc41f13a` Rope, `f6b2c3381c` Bend, Carry lean and explicit rope fixture types. | Four dirty `internal/object-articulation` paths prepare checked atomic placement. Join both action-placement callers, `prepare-human-performance/verify.ts` and both `settleHumanSegments.ts` callers. Finish driven-prop admission and settlement, named prop site and articulated tool target reads, then resolve the test-only Grip compatibility adapter. `prepareAuthoredHumanPull.ts` still joins a Balance lean result as a raw part. Preserve the structural rig RangeError for native cloth preparation. |
| Animals, rider, body fit and Archetypes | `aa305a2b77` animal equipment, `b85fe836d2` rider, `7a64580db3` Bearing and expression, `3b11309d39` body fit, trunk and material, `c6700c706a` Assembly, span, moment, fracture, material, course and costume. | The Trunk Clearance test is dirty pending Jump's checked Query and Keep. `35f2027e3a` capture consumption and checked Assembly production are in the same ancestry. `68ee9353f5` supplies the typed Bearing coupling. Verify the older equine rest, landing and canter failures, and dog tests without changing their strict expectations. Audit remaining non-animal ordinary causes against the source inventory. |
| Ball, device, partner and intercept | `8f1e3c76a2` Ball, `9087b60873` device, `c394f43aef` finger acts, `cd3818129d` partner/touch, `adc01bc29f` intercept and prop flight, `c464d83acf` Trunk readers, `84d37e420c` held and contact frames. | Sprint and Balance are draft source. Finish `prepareSprintStart.ts` with checked plan and phase clock and join `Sport.athletics`. Avoid registering unsupported hand contact when set is refused. Convert Balance force/open entry and command fixtures to the checked keep, lean and shift contracts, then join Shared Motion's Everyday/Tasks/Pull and Custody's carrying reader. |
| Ledge, ensemble, Engine, Recovery and hosts | `7cca987cd6` Ledge, `55d83818a7` Variation/Frame, `5417f3b1f5` Engine camera/zone/rate, `ac6a55a0ed` profile and scalar articulation, `ba54d2f666` unbounded caps, `35f2027e3a` Capture, `2515144eb8` Recovery chart split, graph and row readers. | Validate the published chart batch and inspect the independent Recovery camera admission lane. Read `Frame.ofResult` directly in `prepareGroupReaction`, `everydayLook` and `sceneResponseLook`. Recheck the older Ledge/Gallery failures and trace installed SDK and host checks by revision. |

## Verification and audit

Run all type checks in CI. The lead stopped the local watch at 04:56:06 KST on 2026-12-12 during the 04:38:57 rebuild. That rebuild and the earlier 04:11:54 launcher failure have no verdict. The last complete local watch, started at 03:22:11, reported 552 deduplicated diagnostics, 351 in Motion and 201 in Human. It read an earlier source state. Use hosted results for the exact revision now. [Machine record](architecture/machine-lock.md)

At the source cut the PR showed one check passed, six pending and zero failed on `f6b2c3381c`. Its `test-build` run was queued. The earlier `68ee9353f5` run failed in the test type check, with logged annotations in Motion, Human and other packages. Examples include workout, Grip, Reaction and Tasks readers. Some were changed in later source, so take the next complete log before classifying the current failures. [Queued product-cut check](https://github.com/samchon/automovie/actions/runs/48869041434) · [Completed earlier type failure](https://github.com/samchon/automovie/actions/runs/48867698683)

The `website` job on the product cut subsequently failed to collect three suites. `operateLongInsert.ts` declares `opened` at lines 227 and 388 in the same scope. Both declarations were confirmed in the checkout. Resolve the duplicate around the two insertion stages before rerunning this route. The machine kept the source unchanged for handoff. [Website failure on the product cut](https://github.com/samchon/automovie/actions/runs/48869041426/job/150280472565)

Before the coding-only instruction, Geometry passed Engine 94/94 and Recovery 8/8. The 03:39 follow-through batch passed Engine, Recovery and Render and failed Ledge and Gallery. The broad Motion run recorded 243/363 and Office/Monkey failures. The Jump/Flight run on `1a71740589` recorded 61/64, with descent integration and front-somersault landing still awaiting a run after fixes. The last local runtime batch was stopped at 03:56:29 KST without a verdict. Use the selection and revision in the machine record for each result.

Only existing Human type syntax was authorized for correction. `50baf16c39` fixes ten syntax locations in eight files. The later Human errors require source attribution. The older `AutoMovieHumanRootMerge` call to `AutoMovieEngineLoftPoint.sampler` and `humanCrotchBindingHeight` call to `AutoMovieEngineLoftChain.ring` already read result values as raw data at `55b2884d1a`. The baseline of every Human diagnostic has yet to be checked. Keep protected Human paths unchanged beyond the authorized syntax commit and route new cross-package regressions to the shared producer.

The audit detected early runtime runs before the user's coding-only cutoff, transient whitespace and declaration violations, and source writes via PowerShell instead of editor or TypeScript in Rider, Group and `ANGLES.ts`, and Floor `motionHumanLieOn.ts`. The owners switched to editor patches. The user requested frequent fast-forward checkpoints, which were pushed before some earlier CI runs finished. Campaign CI lets a running check finish and changes the queued revision to the newest push. These are checkpoint and CI records, with first-pass and integrated verification still open.

## Resume order

1. Restore the exact local source cut and assign each source one autonomous writer. The product changes in the path inventory are intentionally left as source work. Keep all committed checkpoints and reproduce dirty paths from this checkout if changing machines.
2. Review each producer and its real callers as one scope. Return an ordinary diagnostic at its origin, keep warning and error order, and carry only the usable partial actually prepared. Retain strict invariants and required raw SDK boundaries. For recorded nested refusals, publish contacts, cues, effects and completion only for the interval actually played.
3. Finish the first implementation and its fixture edits in whole-scope batches. Keep predicate and Evidence statements out of changes. Work in PowerShell, use editor or TypeScript for edits, and push coherent commits normally to the draft branch. There is no worker approval step.
4. Review the next completed CI of the same committed producers and readers by cause. Use a committed, coherent scope for any partial experiment. Affected local package Vitest selections can run without a type command. Leave full suites and all type checks to CI. Read all applicable check results before a new repair batch.

## Uncommitted product paths at the source cut

These are the actual `git status --porcelain` entries at the product cut. Preserve modifications, deletions and the untracked interface. They are separate from the published checkpoints.

```text
 M packages/motions/src/authoring/AutoMovieMotionHumanBalance.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanBase.test.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanBase.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanClearance.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanEntry.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanGuard.test.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanGuard.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanPose.test.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanPose.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanTrunk.test.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanWarp.test.ts
 M packages/motions/src/authoring/AutoMovieMotionHumanWarp.ts
 M packages/motions/src/entity/AutoMovieMotionProp.ts
 M packages/motions/src/everyday/AutoMovieMotionHumanEveryday.test.ts
 M packages/motions/src/everyday/AutoMovieMotionHumanSeatedTransitions.test.ts
 M packages/motions/src/exercise/AutoMovieMotionHumanMatCircuit.test.ts
 M packages/motions/src/firearm/AutoMovieMotionHumanFirearm.test.ts
 M packages/motions/src/firearm/AutoMovieMotionHumanFirearm.ts
 M packages/motions/src/grappling/AutoMovieMotionHumanGrappling.test.ts
 M packages/motions/src/grappling/AutoMovieMotionHumanHostage.ts
 M packages/motions/src/internal/action-admission/admitHumanClaims.test.ts
 M packages/motions/src/internal/approach-placement/prepareBaseNestle.ts
 M packages/motions/src/internal/approach-placement/prepareHumanStandoff.test.ts
 M packages/motions/src/internal/approach-placement/prepareHumanStandoff.ts
 M packages/motions/src/internal/arm-targeting/operate/plan.ts
 M packages/motions/src/internal/balance-authoring/prepareAdmitHumanBalanceKeep.ts
 D packages/motions/src/internal/balance-authoring/prepareHeldHumanBalanceRead.ts
 M packages/motions/src/internal/balance-authoring/prepareHumanBalanceForces.ts
 M packages/motions/src/internal/balance-authoring/prepareHumanBalanceKeep.ts
 M packages/motions/src/internal/balance-authoring/prepareHumanBalanceLateralShift.ts
 M packages/motions/src/internal/balance-authoring/prepareHumanBalanceLeanInto.ts
 M packages/motions/src/internal/balance-authoring/prepareHumanBalancePoise.ts
 M packages/motions/src/internal/balance-authoring/prepareLeantHumanBalance.ts
 M packages/motions/src/internal/ball-delivery/prepareHeldThrow.ts
 M packages/motions/src/internal/ball-delivery/prepareStrideSportBallThrow.ts
 M packages/motions/src/internal/ball-delivery/prepareWindmillSportBallThrow.ts
 M packages/motions/src/internal/base/baseNestle.ts
 M packages/motions/src/internal/everyday/everydayKneel.test.ts
 M packages/motions/src/internal/everyday/everydayLeanOn.ts
 M packages/motions/src/internal/everyday/everydayLook.test.ts
 M packages/motions/src/internal/everyday/everydayPointAt.ts
 M packages/motions/src/internal/exercise-floor/prepareBurpee.ts
 M packages/motions/src/internal/face-gestures/checkWatch.test.ts
 M packages/motions/src/internal/face-gestures/mimedHandToFacePhone.test.ts
 M packages/motions/src/internal/face-gestures/prepareRubEyes.test.ts
 M packages/motions/src/internal/frame-composition/prepareAvailableHumanReadTime.test.ts
 M packages/motions/src/internal/guard-footwork/prepareHumanGuardFoot.ts
 M packages/motions/src/internal/guard-pose/prepareHumanGuardTake.ts
 M packages/motions/src/internal/hostage/hostageDisarm.ts
 M packages/motions/src/internal/hostage/hostageHeld.ts
 M packages/motions/src/internal/hostage/hostageHold.ts
 M packages/motions/src/internal/hostage/hostageYieldWeapon.ts
 M packages/motions/src/internal/human-reaction/contact-response/give/trunk.ts
 M packages/motions/src/internal/human-reaction/environment/slipOnIce.ts
 M packages/motions/src/internal/human-reaction/reactionTemplates-motion/balanceRecovery.test.ts
 M packages/motions/src/internal/lap-support/prepareBaseLap.test.ts
 M packages/motions/src/internal/locomotion/planWalkApproachTo.ts
 M packages/motions/src/internal/object-articulation/place-human-driven-props/prepareSpan.ts
 M packages/motions/src/internal/object-articulation/place-human-driven-props/refuse.ts
 M packages/motions/src/internal/object-articulation/placeHumanDrivenProps.test.ts
 M packages/motions/src/internal/object-articulation/placeHumanDrivenProps.ts
 M packages/motions/src/internal/physical-care/prepareHumanBandageWrap.test.ts
 M packages/motions/src/internal/physical-care/prepareHumanCprReach.ts
 M packages/motions/src/internal/physical-care/prepareHumanInfantCradle.test.ts
 M packages/motions/src/internal/pose-clearance/IPrepareHumanClearanceCrownOpeningProps.ts
 M packages/motions/src/internal/pose-clearance/prepareHumanClearanceCrownOpening.test.ts
 M packages/motions/src/internal/pose-clearance/prepareHumanClearanceCrownOpening.ts
 M packages/motions/src/internal/pose-warp/admitHumanWarpMask.test.ts
 M packages/motions/src/internal/pose-warp/admitHumanWarpMask.ts
 M packages/motions/src/internal/pose-warp/admitHumanWarpWindow.test.ts
 M packages/motions/src/internal/pose-warp/admitHumanWarpWindow.ts
 M packages/motions/src/internal/pose-warp/prepareHumanWarpEffector.ts
 M packages/motions/src/internal/pose-warp/prepareHumanWarpRoot.ts
 M packages/motions/src/internal/pose/poseExercise.ts
 M packages/motions/src/internal/prepared-track-sampling/prepareHumanOverHeadBrace.ts
 M packages/motions/src/internal/prepared-tracks/IHumanFittedKeyPlacement.ts
 M packages/motions/src/internal/prepared-tracks/placeHumanFittedKeys.ts
 M packages/motions/src/internal/prepared-tracks/prepareHumanFootwork.ts
 M packages/motions/src/internal/seated-placement/prepareSitBalance.test.ts
 M packages/motions/src/internal/seated-transitions/prepareSeatedShift.test.ts
 M packages/motions/src/internal/seated-transitions/seatedTransitionsCrossAnkleOverKnee.test.ts
 M packages/motions/src/internal/seated-transitions/seatedTransitionsRise.test.ts
 M packages/motions/src/internal/seated-transitions/seatedTransitionsSit.test.ts
 M packages/motions/src/internal/sprint-start/SprintBlocksContext.ts
 M packages/motions/src/internal/sprint-start/SprintSetContext.ts
 M packages/motions/src/internal/sprint-start/planSprintStart.ts
 M packages/motions/src/internal/sprint-start/sprintStartBlocks.ts
 M packages/motions/src/internal/sprint-start/sprintStartSet.ts
 M packages/motions/src/internal/sprint-start/sprintStartSetFit.ts
 M packages/motions/src/internal/staged-motion/partner-sequences/prepareStageGrappleContact.ts
 M packages/motions/src/internal/staged-motion/partner-sequences/stageGrapple.ts
 M packages/motions/src/internal/staged-motion/prop-poses/humanWeaponFirearmDraw.ts
 M packages/motions/src/internal/stretching/prepareFloorFold.ts
 M packages/motions/src/internal/stretching/stretchSelfContact.ts
 M packages/motions/src/internal/striking-actions/prepareHumanStrikeDefend.ts
 M packages/motions/src/internal/striking-actions/prepareHumanStrikeGuard.ts
 M packages/motions/src/internal/striking-actions/prepareHumanStrikeKnee.ts
 M packages/motions/src/internal/striking-actions/prepareHumanStrikePunch.ts
 M packages/motions/src/internal/touch-contact/prepare-human-touch-action/act.ts
 M packages/motions/src/internal/vehicle-riding/plants.ts
 M packages/motions/src/internal/vehicle-riding/vehicleRidingKitesurf.ts
 M packages/motions/src/internal/vehicle-riding/vehicleRidingWaterSki.ts
 M packages/motions/src/internal/vehicle-riding/vehicleRidingWindsurf.ts
 M packages/motions/src/internal/weapon/headed.ts
 M packages/motions/src/internal/workout-planning/prepareFloorWorkoutHold.ts
 M packages/motions/src/internal/workout-planning/prepareStandingExercise.test.ts
 M packages/motions/src/internal/workout-planning/prepareStandingExercise.ts
 M packages/motions/src/internal/workout-planning/prepareStandingWorkout.test.ts
 M packages/motions/src/internal/workout-planning/prepareStandingWorkout.ts
 M packages/motions/src/internal/workout-planning/standing-exercise/prepareASkip.ts
 M packages/motions/src/internal/workout-planning/standing-exercise/prepareRopeTurns.ts
 M packages/motions/src/internal/workshop-actions/prepareHumanCrankJack.ts
 M packages/motions/src/reaction/AutoMovieMotionHumanIceSlip.test.ts
 M packages/motions/src/reaction/AutoMovieMotionHumanReaction.test.ts
 M packages/motions/src/reaction/AutoMovieMotionHumanReaction.ts
 M packages/motions/src/scene/AutoMovieMotionHumanScene.test.ts
 M packages/motions/src/sport/AutoMovieMotionHumanThrowing.test.ts
 M packages/motions/src/tasks/AutoMovieMotionHumanTasks.test.ts
 M packages/motions/src/tasks/AutoMovieMotionHumanTasks.ts
?? packages/motions/src/internal/guard-pose/IHumanGuardPreparedPrefix.ts
```
