# Implementation gaps after the result migration

Finish [#5117](../result-refactor-handoff.md) and obtain a completed zero-error test watch first. Use this inventory to assign the next work on [PR #5016](https://github.com/samchon/automovie/pull/5016). The source snapshot is `eb42b712d1` on 2026-12-12 KST, excluding concurrent edits. This was a read-only comparison. No build, playback or capture ran for this inventory.

## 1. Complete seven missing Gallery compositions

The [scene list](../../gallery/src/scenes/SCENES.ts) includes [SCENES_PLANNED](../../gallery/src/scenes/data/SCENES_PLANNED.ts). Seven entries still call [planned](../../gallery/src/scenes/data/SceneBuild.ts), which returns an empty cast, a null composition and no takes. These are confirmed gaps in Gallery. Check SDK coverage separately before adding any public operation.

| Scene IDs | Lines at this revision | Tracked issues |
| --- | --- | --- |
| `line-volley`, `column-to-square` | 408, 423 | #4949 |
| `mounted-archery`, `chariot` | 557, 646 | #4950 |
| `cannon-crew` | 571 | #4952 |
| `siege` | 631 | #4951, #4956 |
| `throwing-weapons` | 662 | #4955 |

For each entry, compare the issue with the public API, identify any missing operation and check the composed scene through the installed SDK, Gallery bake and website scene checks. Verify that the resulting takes play all roles and report failures without emitting effects after a refused interval.

The eighth nonempty `needs` row belongs to `grappling` at line 1201. It calls `scene` and describes independent rehearsed reactions. Verify whether those takes exercise the public paired action required by #4942. Keep it separate from the seven empty entries.

## 2. Reconcile the 50 previously missing command names

The [December 10 audit](dossier.md#independent-re-audit-of-the-inherited-scope) used `ae98164673`. Its 50 names across 21 issues have left [MISSING_COMMANDS](../../gallery/src/motions/package/MISSING_COMMANDS.ts). No scene data file contains a literal numeric `refusedUntil` marker. [SceneStatus.test.ts](../../gallery/src/scenes/package/SceneStatus.test.ts) checks the registry against scene use. A scene rewrite can remove the need for a command without implementing the original request.

Matching each old key as a whole word in [MotionInventory](../../gallery/src/motions/package/MotionInventory.ts) finds 37 names. Check these for behavior and variety through their consumers before reopening a missing-template issue.

| Family | Names retained |
| --- | --- |
| Daily actions and handling | `checkPhone`, `photograph`, `selfie`, `smoke`, `lightCigarette`, `applyLipstick`, `applyCream`, `blowNose`, `fanSelf`, `tiptoe`, `aidWalk`, `jacketOn`, `approachCart` |
| Exercise | `aSkip`, `jumpRope`, `burpee`, `hipThrust`, `benchPress`, `rowing`, `cycling`, `seatedFold`, `hurdlerStretch`, `pnfHamstring` |
| Sports and partners | `chestTrap`, `thighTrap`, `goalkeeperDiveLeft`, `goalkeeperDiveRight`, `slidingTackle`, `barSwing`, `fosburyFlop`, `hammerTurn`, `golfDrive`, `golfPutt`, `splitStep`, `baseballHit`, `armWrestle`, `grapple` |

Twelve more names have corresponding compositions. Compare the original requirements with the actual parameters and outcomes before deciding whether a gap remains.

| Former name | Current route | Check |
| --- | --- | --- |
| `mopTwoHanded` (#4918) | [Household](../../gallery/src/scenes/data/SCENES_HOUSEHOLD.ts) takes two grips and calls `mop` | Both hands retain the shaft through the stroke. |
| `wallSit` (#4925) | [Workout](../../gallery/src/scenes/data/SCENES_WORKOUT.ts) passes the kind to `workout` | Wall support lasts through the hold. |
| `sledPush` (#4944) | [Interaction](../../gallery/src/scenes/data/SCENES_INTERACTION.ts) uses `pushPull` | Distinguish fixed effort from actual travel under load. |
| `cartwheelRight`, `cartwheelLeft`, `roundOffRight`, `roundOffLeft`, `frontHandspring`, `handspringVault` (#4930) | [Games](../../gallery/src/scenes/data/SCENES_GAMES.ts) and [Field](../../gallery/src/scenes/data/SCENES_FIELD.ts) pass [contact courses](../../gallery/src/scenes/data/tumblingCourse.ts) to `tumble` | Check both sides, contact order and landings. |
| `readyPosition`, `golfAddress`, `battingStance` (#4862, #4935) | [Sport address](../../gallery/src/scenes/data/sportAddress.ts) supplies `racketReady`, `golfAddress` and `battingAddress` to the racket and baseball actions | Verify that play starts from each authored stance. |

The last name, `sabre` (#4946), disappeared in `d56f7c2e0d`. [Partner](../../gallery/src/scenes/data/SCENES_PARTNER.ts) now describes padded rehearsal props in `cavalry-charge`. The replacement scene leaves the original issue's coverage unresolved.

## 3. Distinguish implementation from verification

The [capture inventory](../visual/inventory.md) counted exports in selected folders. Repeating its source count at this snapshot finds 565 primitive and 440 template declarations. Count lines beginning with optional whitespace and `export function` or `export const` in non-test `AutoMovieMotion*.ts` files directly under the listed folders. Helpers and constants count too. The older 528 and 262 totals cannot serve as today's coverage denominators. The engine's [pendingKernel](../../packages/engine/src/internal/pendingKernel.ts) has no other reference under engine source. Neither count establishes behavior.

The [accepted issues](dossier.md#accepted-issues-by-owner) list 189 inherited rows. Search commit bodies and subjects with `git log --format=%B 1ee469e100..eb42b712d1 -- packages gallery test website .github` for each literal `#` and issue number followed by a word boundary. This finds 162 issue numbers. The other 27 need direct source tracing, including changes that arrived through master. A mention alone never closes a row.

| Dossier owner | Rows | Without a matching reference | Next comparison |
| --- | ---: | --- | --- |
| Motion core | 37 | #3530, #4867, #4873, #4892, #4896, #4900, #4911, #4970, #4973, #4979, #4993, #4849, #4958, #4966, #4974 | Trace each [core handover](../architecture/motion-core-handover.md) defect to its solver, caller and affected bodies. Check the original #4978 blockers against the [transport choice](../../packages/motions/src/internal/arm-trajectory/prepareHumanArmTransportChoice.ts). |
| Motion combat | 44 | None | Reconcile the scene exceptions above with [the handover](../visual/combat-scope.md). |
| Everyday | 31 | #4901, #4914, #4920, #4995 | Recheck [the interrupted round](../visual/everyday-exercise-round1.md) for tool custody, toe travel, stretch and knitting. |
| Motion visual | 16 | None | Compare #5028 and #5055 with [entity coverage](../visual/entity-archetypes.md) and the [stopped capture](../visual/motion-visual-handover.md). |
| Render | 10 | None | Check [render findings](../performance/render-findings.md) against current delivery, collision and pass outputs. |
| Tests and CI | 12 | None | Reconcile [CI failures](../ci/inventory.md) and #5099/#5100 Gallery coverage on one head. #5033 is pre-merge cleanup. |
| Trackers | 3 | #5002, #5013 | Check child acceptance and master CI for both and #4948. |
| Scaffold and CLI | 36 | #5020, #5021, #5023, #5024, #5041, #5082 | Check [scaffold audit](../scaffold/audit.md) against an installed project, including error output, help, generated files, contract mode and validation. |

### Existing implementations among the 27

| Issues | What supersedes a missing-code diagnosis | Remaining check |
| --- | --- | --- |
| #3530 | `cd1c47e8b8` removed the single-radius `REACH.ts`. [Measured shoulder region](../../packages/engine/src/internal/kinematics/swing-twist-region/prepareMeasuredShoulderRegion.ts) now handles calibrated directions. | Check accepted and refused directions on both shoulders. |
| #4892, #4920 | [Stretch](../../packages/motions/src/internal/stretching/stretch.ts) routes cross-body, quadriceps and tree through [self contact](../../packages/motions/src/internal/stretching/stretchSelfContact.ts) and documents overhead side stretch. | Verify side selection and actual contacts through the public exercise entry. |
| #4896, #4914 | [Push and pull](../../packages/motions/src/internal/push-pull/pushPull.ts) separates a stationary press from travel and checks a drag destination. [Tiptoe](../../packages/motions/src/internal/gait-actions/prepareHumanTiptoe.ts) has a dedicated preparation. | Compare planted and moving loads, then verify forefoot support through travel. |
| #4958, #4966, #4974 | The [dog and ox scene](../../gallery/src/scenes/data/SCENES_PLANNED.ts) calls `scene`. [Braced aid walk](../../packages/motions/src/internal/mobility-aids/support-steps/HumanAidWalk.ts) and [jacket preparation](../../packages/motions/src/internal/wardrobe/prepareWardrobeJacketOn.ts) exist. | Check attachment continuity, shared timing and both sleeves in the composed scenes. |
| #4901, #4995 | [Held tool fixture](../../packages/motions/src/internal/test/motions/heldToolContext.ts) and [knitting test](../../packages/motions/src/internal/textile-actions/prepareHumanKnitStitch.test.ts) exist. The dossier records earlier passing knitting runs. | Recheck all five household tasks with the same grip owner through each trace. |
| #5020, #5021, #5023, #5024 | `f92434713a` added [nested errors](../../packages/cli/src/internal/command/describeCliError.ts) and [help flags](../../packages/cli/src/internal/command/readCliArguments.ts). `30bce9e5a5` changed [reference stripping](../../packages/template/src/internal/scaffold/removeMarkdownReferences.ts) and [generated ignores](../../packages/template/scaffold/production/_gitignore). | Check installed output and preservation of fenced examples. |
| #5041, #5082 | `c39a0df988` narrowed [shot contracts](../../packages/engine/src/film/AutoMovieEngineShotContract.ts). `a6082a02ec` added the [module format reader](../../packages/cli/src/internal/production/imports/readProductionModuleFormat.ts). | Verify public callers and an installed check whose runtime omits the format. |

Nine motion questions and two trackers remain in this group. [Reach](../../packages/motions/src/authoring/AutoMovieMotionHumanReach.ts) documents an off-line `windup.target` for #4973. Check that the authored point survives preparation. Exercise #4867, #4873, #4970 and #4979 through the [swivel keys](../../packages/motions/src/internal/arm-trajectory/kinematics/prepareHumanArmSwivelKey.ts) and the transport planner. Check #4900 at simultaneous contact, #4911 across skill levels, #4993 from a nonstanding entry and #4849 across all four seated footwear changes. Track #5002 and #5013 through their children.

## 4. Recheck the later staging scope

The [14 staging rows](dossier.md#staging-campaign-5101) are separate from the 189. Three lack references in the same search. Each has existing code to check before adding behavior.

| Issues | Existing route and unresolved check |
| --- | --- |
| #5108, #5113, #5114 | [Gait](../../packages/motions/src/locomotion/AutoMovieMotionHumanGait.ts), [walk cuts](../../packages/motions/src/internal/locomotion/walkCuts.ts) and [kneeling](../../packages/motions/src/internal/everyday/everydayKneel.ts) already expose transitions or overlays. Verify settled stops, seated and kneeling overlays and legal non-contact exits through public compositions. |
| #5102, #5116 | Finish result propagation and playable partials under #5117. Check all six public boundaries in the dossier. |
| #5103, #5104, #5107 | Recheck changed geometry, public names and [face cues](../../packages/render/src/internal/polygon-body/prepareCartoonFaceDriver.ts) in an animated capture. |
| #5105, #5106, #5109 | Inspect draft video, [headless camera checks](../../packages/render/src/internal/camera-inspection/precheckFilmCamera.ts), rhythm and expected contact diagnostics on one installation. |
| #5110, #5111, #5112 | Exercise [group reactions](../../packages/motions/src/internal/group/prepareGroupReaction.ts), moving focus, optional avoidance and the installed scaffold's public examples. |

Route existing implementations with insufficient checks to [test gaps](test-gaps.md). Use [remaining optimization](../optimization/remaining.md) for cost questions. Record a missing implementation only after identifying the unsupported public operation or absent composition.
